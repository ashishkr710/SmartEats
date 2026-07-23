import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, type EntityManager } from 'typeorm';
import { Order, OrderStatus, PaymentStatus, type OrderItem } from './entities/order.entity';
import { OrderStatusHistory } from './entities/order-status-history.entity';
import { OutboxEvent } from './entities/outbox-event.entity';
import { CartService } from '../cart/cart.service';
import { CouponsService } from '../coupons/coupons.service';
import { PaymentService } from '../payment/payment.service';
import { KafkaService } from '../shared/kafka/kafka.service';
import { Logger } from '../shared/logger/logger.service';
import type { CheckoutDto, CancelOrderDto, ListOrdersDto, UpdateOrderStatusDto } from './dto/order.dto';

const DELIVERY_FEE = 30; // ₹30 flat delivery fee (replace with dynamic calculation)

const STATUS_TRANSITIONS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
  [OrderStatus.PREPARING]: [OrderStatus.READY, OrderStatus.CANCELLED],
  [OrderStatus.READY]: [OrderStatus.DRIVER_ASSIGNED],
  [OrderStatus.DRIVER_ASSIGNED]: [OrderStatus.PICKED_UP],
  [OrderStatus.PICKED_UP]: [OrderStatus.DELIVERED],
  [OrderStatus.DELIVERED]: [OrderStatus.REFUNDED],
  [OrderStatus.CANCELLED]: [OrderStatus.REFUNDED],
};

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepo: Repository<Order>,
    @InjectRepository(OrderStatusHistory)
    private readonly historyRepo: Repository<OrderStatusHistory>,
    @InjectRepository(OutboxEvent)
    private readonly outboxRepo: Repository<OutboxEvent>,
    private readonly dataSource: DataSource,
    private readonly cartService: CartService,
    private readonly couponsService: CouponsService,
    private readonly paymentService: PaymentService,
    private readonly kafkaService: KafkaService,
    private readonly logger: Logger,
  ) {}

  // ─── Checkout (Place Order) ───────────────────────────────────────────────

  async checkout(customerId: string, dto: CheckoutDto): Promise<Order> {
    // 1. Idempotency check
    const existing = await this.orderRepo.findOne({
      where: { idempotencyKey: dto.idempotencyKey },
    });
    if (existing) {
      this.logger.log(`Idempotent request — returning existing order ${existing.id}`, 'OrdersService');
      return existing;
    }

    // 2. Load and validate cart
    const cart = await this.cartService.getCart(customerId);
    if (!cart.items.length || !cart.restaurantId) {
      throw new BadRequestException('Cart is empty');
    }

    // 3. Calculate amounts
    const subtotal = this.cartService.getSubtotal(cart);
    const discountAmount = cart.discountAmount;
    const totalAmount = Math.max(0, subtotal + DELIVERY_FEE - discountAmount);

    // 4. Create payment intent
    const paymentResult = await this.paymentService.createPaymentIntent({
      amount: totalAmount,
      currency: 'inr',
      customerId,
      orderId: dto.idempotencyKey, // use idempotency key as order reference before ID exists
      idempotencyKey: dto.idempotencyKey,
    });

    // 5. Transactional write: Order + StatusHistory + OutboxEvent
    const items: OrderItem[] = cart.items.map((i) => ({
      menuItemId: i.menuItemId,
      name: i.name,
      price: i.price,
      quantity: i.quantity,
      specialInstructions: i.specialInstructions,
    }));

    const order = await this.dataSource.transaction(async (em: EntityManager) => {
      const newOrder = em.create(Order, {
        customerId,
        restaurantId: cart.restaurantId!,
        idempotencyKey: dto.idempotencyKey,
        status: OrderStatus.PENDING,
        items,
        deliveryAddress: dto.deliveryAddress,
        subtotal,
        deliveryFee: DELIVERY_FEE,
        discountAmount,
        totalAmount,
        couponCode: cart.couponCode,
        paymentStatus: PaymentStatus.PENDING,
        stripePaymentIntentId: paymentResult.paymentIntentId,
        specialInstructions: dto.specialInstructions ?? null,
      });

      const saved = await em.save(Order, newOrder);

      // Status history
      await em.save(OrderStatusHistory, {
        orderId: saved.id,
        status: OrderStatus.PENDING,
        note: 'Order placed',
        changedBy: customerId,
      });

      // Outbox event
      await em.save(OutboxEvent, {
        aggregateId: saved.id,
        aggregateType: 'Order',
        eventType: 'order.placed',
        payload: {
          orderId: saved.id,
          customerId,
          restaurantId: cart.restaurantId,
          items,
          totalAmount,
          paymentIntentId: paymentResult.paymentIntentId,
        },
        published: false,
      });

      return saved;
    });

    // 6. Consume coupon (async, non-blocking)
    if (cart.couponCode) {
      this.couponsService.consume(cart.couponCode).catch((err: unknown) => {
        this.logger.error(`Failed to consume coupon: ${(err as Error).message}`, undefined, 'OrdersService');
      });
    }

    // 7. Clear cart
    await this.cartService.clearCart(customerId);

    // 8. Publish event (also written to outbox for reliability)
    await this.kafkaService.publish('order.placed', {
      orderId: order.id,
      customerId,
      restaurantId: cart.restaurantId,
      totalAmount,
      paymentIntentId: paymentResult.paymentIntentId,
      clientSecret: paymentResult.clientSecret,
    }, order.id);

    this.logger.log(`Order placed: ${order.id}`, 'OrdersService');
    return order;
  }

  // ─── List orders (customer view) ──────────────────────────────────────────

  async listOrders(customerId: string, dto: ListOrdersDto) {
    const page = dto.page ?? 1;
    const limit = Math.min(dto.limit ?? 10, 50);
    const skip = (page - 1) * limit;

    const [data, total] = await this.orderRepo.findAndCount({
      where: { customerId },
      order: { createdAt: 'DESC' },
      take: limit,
      skip,
      relations: ['statusHistory'],
    });

    return { data, total, page, limit, pages: Math.ceil(total / limit) };
  }

  // ─── Get single order ─────────────────────────────────────────────────────

  async findById(orderId: string, requesterId: string, requesterRole: string): Promise<Order> {
    const order = await this.orderRepo.findOne({
      where: { id: orderId },
      relations: ['statusHistory'],
    });

    if (!order) throw new NotFoundException(`Order ${orderId} not found`);

    // Authorization: customer only sees their own, restaurant owner sees their restaurant's
    if (
      requesterRole !== 'ADMIN' &&
      order.customerId !== requesterId &&
      order.restaurantId !== requesterId
    ) {
      throw new ForbiddenException('Access denied');
    }

    return order;
  }

  // ─── Cancel order (customer) ──────────────────────────────────────────────

  async cancelOrder(orderId: string, customerId: string, dto: CancelOrderDto): Promise<Order> {
    const order = await this.orderRepo.findOne({ where: { id: orderId } });
    if (!order) throw new NotFoundException(`Order ${orderId} not found`);
    if (order.customerId !== customerId) throw new ForbiddenException('Access denied');

    const cancellable = [OrderStatus.PENDING, OrderStatus.CONFIRMED];
    if (!cancellable.includes(order.status)) {
      throw new BadRequestException(
        `Cannot cancel order in status "${order.status}". Only PENDING or CONFIRMED orders can be cancelled.`,
      );
    }

    return this.transitionStatus(
      order,
      OrderStatus.CANCELLED,
      customerId,
      dto.reason,
    );
  }

  // ─── Restaurant: update order status ──────────────────────────────────────

  async updateStatus(
    orderId: string,
    actorId: string,
    actorRole: string,
    dto: UpdateOrderStatusDto,
  ): Promise<Order> {
    const order = await this.orderRepo.findOne({ where: { id: orderId } });
    if (!order) throw new NotFoundException(`Order ${orderId} not found`);

    // Authorization: restaurant owner can only manage their own orders
    if (actorRole === 'RESTAURANT_OWNER' && order.restaurantId !== actorId) {
      throw new ForbiddenException('Access denied');
    }

    const newStatus = dto.status as OrderStatus;
    return this.transitionStatus(order, newStatus, actorId, dto.note ?? null);
  }

  // ─── Restaurant: list incoming orders ─────────────────────────────────────

  async listRestaurantOrders(restaurantId: string, dto: ListOrdersDto) {
    const page = dto.page ?? 1;
    const limit = Math.min(dto.limit ?? 10, 50);
    const skip = (page - 1) * limit;

    const [data, total] = await this.orderRepo.findAndCount({
      where: { restaurantId },
      order: { createdAt: 'DESC' },
      take: limit,
      skip,
    });

    return { data, total, page, limit, pages: Math.ceil(total / limit) };
  }

  // ─── Payment webhook handlers ─────────────────────────────────────────────

  async handlePaymentSuccess(orderId: string, paymentIntentId: string): Promise<void> {
    const order = await this.orderRepo.findOne({ where: { id: orderId } });
    if (!order) {
      this.logger.warn(`Payment success for unknown order: ${orderId}`, 'OrdersService');
      return;
    }

    order.paymentStatus = PaymentStatus.COMPLETED;
    await this.orderRepo.save(order);

    await this.kafkaService.publish('payment.completed', {
      orderId,
      restaurantId: order.restaurantId,
      customerId: order.customerId,
      amount: order.totalAmount,
      paymentIntentId,
    }, orderId);

    this.logger.log(`Payment completed for order ${orderId}`, 'OrdersService');
  }

  async handlePaymentFailure(orderId: string): Promise<void> {
    const order = await this.orderRepo.findOne({ where: { id: orderId } });
    if (!order) return;

    order.paymentStatus = PaymentStatus.FAILED;
    order.status = OrderStatus.CANCELLED;
    order.cancelledAt = new Date();
    order.cancellationReason = 'Payment failed';
    await this.orderRepo.save(order);

    await this.kafkaService.publish('payment.failed', {
      orderId,
      customerId: order.customerId,
    }, orderId);
  }

  // ─── Saga event handlers ─────────────────────────────────────────────────

  async handleDriverAssigned(payload: { orderId: string; driverId: string }): Promise<void> {
    const order = await this.orderRepo.findOne({ where: { id: payload.orderId } });
    if (!order) return;

    order.driverId = payload.driverId;
    await this.transitionStatus(order, OrderStatus.DRIVER_ASSIGNED, 'system', 'Driver assigned');
  }

  async handleOrderPickedUp(payload: { orderId: string }): Promise<void> {
    const order = await this.orderRepo.findOne({ where: { id: payload.orderId } });
    if (!order) return;
    await this.transitionStatus(order, OrderStatus.PICKED_UP, 'system', 'Driver picked up order');
  }

  async handleOrderDelivered(payload: { orderId: string }): Promise<void> {
    const order = await this.orderRepo.findOne({ where: { id: payload.orderId } });
    if (!order) return;

    order.deliveredAt = new Date();
    order.paymentStatus = PaymentStatus.COMPLETED;
    await this.orderRepo.save(order);
    await this.transitionStatus(order, OrderStatus.DELIVERED, 'system', 'Order delivered');

    await this.kafkaService.publish('order.status.updated', {
      orderId: order.id,
      customerId: order.customerId,
      status: OrderStatus.DELIVERED,
    }, order.id);
  }

  // ─── Private helpers ──────────────────────────────────────────────────────

  private async transitionStatus(
    order: Order,
    newStatus: OrderStatus,
    changedBy: string,
    note: string | null,
  ): Promise<Order> {
    const allowed = STATUS_TRANSITIONS[order.status] ?? [];
    if (!allowed.includes(newStatus)) {
      throw new BadRequestException(
        `Invalid status transition: ${order.status} → ${newStatus}`,
      );
    }

    order.status = newStatus;
    if (newStatus === OrderStatus.CANCELLED) {
      order.cancelledAt = new Date();
      order.cancellationReason = note;
    }

    const saved = await this.orderRepo.save(order);

    await this.historyRepo.save({
      orderId: order.id,
      status: newStatus,
      note,
      changedBy,
    });

    await this.kafkaService.publish('order.status.updated', {
      orderId: order.id,
      customerId: order.customerId,
      restaurantId: order.restaurantId,
      status: newStatus,
      note,
    }, order.id);

    return saved;
  }
}
