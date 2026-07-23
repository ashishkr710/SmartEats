import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Logger } from '../shared/logger/logger.service';
import { DeliveriesService } from '../deliveries/deliveries.service';
import { DriversService } from '../drivers/drivers.service';

@WebSocketGateway({
  cors: {
    origin: '*', // In production, restrict this to allowedOrigins
  },
})
export class DeliveryGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  // Map of driverId -> socketId
  private driverSockets: Map<string, string> = new Map();
  // Map of customerId -> socketId
  private customerSockets: Map<string, string> = new Map();

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly logger: Logger,
    private readonly deliveriesService: DeliveriesService,
    private readonly driversService: DriversService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth.token || client.handshake.headers['authorization']?.split(' ')[1];
      if (!token) {
        client.disconnect();
        return;
      }

      const secret = this.configService.get<string>('jwt.secret');
      const payload = this.jwtService.verify(token, { secret });
      
      client.data.user = payload;

      if (payload.role === 'DRIVER') {
        this.driverSockets.set(payload.sub, client.id);
        this.logger.debug(`Driver ${payload.sub} connected via WebSocket`, 'DeliveryGateway');
      } else {
        this.customerSockets.set(payload.sub, client.id);
        // Customers can join a room specific to their active delivery
        const deliveryId = client.handshake.query.deliveryId as string;
        if (deliveryId) {
          client.join(`delivery:${deliveryId}`);
          this.logger.debug(`Customer ${payload.sub} tracking delivery ${deliveryId}`, 'DeliveryGateway');
        }
      }
    } catch (err: any) {
      this.logger.warn(`Invalid WebSocket connection attempt: ${err.message}`, 'DeliveryGateway');
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    if (client.data.user) {
      const { sub, role } = client.data.user;
      if (role === 'DRIVER') {
        this.driverSockets.delete(sub);
      } else {
        this.customerSockets.delete(sub);
      }
      this.logger.debug(`${role} ${sub} disconnected`, 'DeliveryGateway');
    }
  }

  @SubscribeMessage('location.update')
  async handleLocationUpdate(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { lat: number; lng: number; deliveryId?: string; speed?: number; heading?: number },
  ) {
    const user = client.data.user;
    if (user?.role !== 'DRIVER') return;

    // 1. Update heartbeat for dispatch system
    await this.driversService.heartbeat(user.sub, data.lat, data.lng);

    // 2. If actively on a delivery, record it and broadcast to customer
    if (data.deliveryId) {
      await this.deliveriesService.recordLocation(
        data.deliveryId,
        user.sub,
        data.lat,
        data.lng,
        data.speed,
        data.heading,
      );

      // Broadcast to any customer in the delivery room
      this.server.to(`delivery:${data.deliveryId}`).emit('driver.location', {
        lat: data.lat,
        lng: data.lng,
        heading: data.heading,
        timestamp: new Date().toISOString(),
      });
    }
  }

  // --- Methods called by internal services ---

  notifyDriverDispatch(driverId: string, delivery: any) {
    const socketId = this.driverSockets.get(driverId);
    if (socketId) {
      this.server.to(socketId).emit('dispatch.request', delivery);
      this.logger.debug(`Sent dispatch.request to driver ${driverId}`, 'DeliveryGateway');
    }
  }
}
