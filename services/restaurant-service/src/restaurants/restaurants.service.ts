import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import slugify from 'slugify';
import { Restaurant } from './entities/restaurant.entity';
import { MenuCategory } from './entities/menu-category.entity';
import { MenuItem } from './entities/menu-item.entity';
import { RestaurantReview } from './entities/restaurant-review.entity';
import type { CreateRestaurantDto } from './dto/create-restaurant.dto';
import type { UpdateRestaurantDto } from './dto/update-restaurant.dto';
import type { SearchRestaurantsDto } from './dto/search-restaurants.dto';
import type { CreateMenuCategoryDto, UpdateMenuCategoryDto } from './dto/create-menu-category.dto';
import type { CreateMenuItemDto, UpdateMenuItemDto, UpdateStockDto } from './dto/create-menu-item.dto';
import type { CreateReviewDto, ReplyToReviewDto } from './dto/create-review.dto';
import { KafkaService } from '../shared/kafka/kafka.service';
import { RedisService } from '../shared/redis/redis.service';
import { SearchService } from '../search/search.service';
import { Logger } from '../shared/logger/logger.service';

const RESTAURANT_CACHE_TTL = 300; // 5 minutes

@Injectable()
export class RestaurantsService {
  constructor(
    @InjectRepository(Restaurant)
    private readonly restaurantRepo: Repository<Restaurant>,
    @InjectRepository(MenuCategory)
    private readonly categoryRepo: Repository<MenuCategory>,
    @InjectRepository(MenuItem)
    private readonly menuItemRepo: Repository<MenuItem>,
    @InjectRepository(RestaurantReview)
    private readonly reviewRepo: Repository<RestaurantReview>,
    private readonly kafkaService: KafkaService,
    private readonly redisService: RedisService,
    private readonly searchService: SearchService,
    private readonly logger: Logger,
    private readonly dataSource: DataSource,
  ) {}

  // ─── Utility ───────────────────────────────────────────────────────────────

  private async generateUniqueSlug(name: string): Promise<string> {
    const baseSlug = slugify(name, { lower: true, strict: true, trim: true });
    let slug = baseSlug;
    let counter = 1;

    while (await this.restaurantRepo.findOne({ where: { slug } })) {
      slug = `${baseSlug}-${counter++}`;
    }

    return slug;
  }

  private cacheKey(id: string): string {
    return `restaurant:${id}`;
  }

  private menuCacheKey(id: string): string {
    return `menu:${id}`;
  }

  // ─── Restaurant CRUD ───────────────────────────────────────────────────────

  async createRestaurant(ownerId: string, dto: CreateRestaurantDto): Promise<Restaurant> {
    const slug = await this.generateUniqueSlug(dto.name);

    const restaurant = this.restaurantRepo.create({
      ...dto,
      ownerId,
      slug,
      isActive: false, // Requires admin approval
      isOpen: false,
    });

    const saved = await this.restaurantRepo.save(restaurant);

    // Index in Elasticsearch
    await this.searchService.indexRestaurant(saved);

    // Publish Kafka event
    await this.kafkaService.publish('restaurant.created', {
      restaurantId: saved.id,
      ownerId,
      name: saved.name,
      city: saved.city,
    }, saved.id);

    this.logger.log(`Restaurant created: ${saved.id} (${saved.name})`, 'RestaurantsService');
    return saved;
  }

  async findAll(dto: SearchRestaurantsDto) {
    // Use Elasticsearch for search with filters
    return this.searchService.searchRestaurants(dto);
  }

  async findBySlug(slug: string): Promise<Restaurant> {
    // Try Redis cache first
    const cached = await this.redisService.getJson<Restaurant>(this.cacheKey(`slug:${slug}`));
    if (cached) return cached;

    const restaurant = await this.restaurantRepo.findOne({
      where: { slug, isActive: true },
    });

    if (!restaurant) {
      throw new NotFoundException('Restaurant not found.');
    }

    await this.redisService.setJson(this.cacheKey(`slug:${slug}`), restaurant, RESTAURANT_CACHE_TTL);
    return restaurant;
  }

  async findById(id: string, includeInactive = false): Promise<Restaurant> {
    const cacheKey = this.cacheKey(id);
    const cached = await this.redisService.getJson<Restaurant>(cacheKey);
    if (cached) return cached;

    const where = includeInactive ? { id } : { id, isActive: true };
    const restaurant = await this.restaurantRepo.findOne({ where });

    if (!restaurant) {
      throw new NotFoundException('Restaurant not found.');
    }

    await this.redisService.setJson(cacheKey, restaurant, RESTAURANT_CACHE_TTL);
    return restaurant;
  }

  async updateRestaurant(
    id: string,
    ownerId: string,
    role: string,
    dto: UpdateRestaurantDto,
  ): Promise<Restaurant> {
    const restaurant = await this.restaurantRepo.findOne({ where: { id } });

    if (!restaurant) throw new NotFoundException('Restaurant not found.');

    // Only owner or admin can update
    if (role !== 'ADMIN' && restaurant.ownerId !== ownerId) {
      throw new ForbiddenException('You do not own this restaurant.');
    }

    const updated = Object.assign(restaurant, dto);
    const saved = await this.restaurantRepo.save(updated);

    // Invalidate cache and re-index
    await this.redisService.del(this.cacheKey(id), this.cacheKey(`slug:${restaurant.slug}`));
    await this.searchService.indexRestaurant(saved);

    await this.kafkaService.publish('restaurant.updated', {
      restaurantId: id,
      changes: Object.keys(dto),
    }, id);

    this.logger.log(`Restaurant updated: ${id}`, 'RestaurantsService');
    return saved;
  }

  async toggleOpenStatus(id: string, ownerId: string): Promise<Restaurant> {
    const restaurant = await this.restaurantRepo.findOne({ where: { id } });

    if (!restaurant) throw new NotFoundException('Restaurant not found.');
    if (restaurant.ownerId !== ownerId) throw new ForbiddenException('You do not own this restaurant.');
    if (!restaurant.isActive) throw new BadRequestException('Restaurant must be approved before going online.');

    restaurant.isOpen = !restaurant.isOpen;
    const saved = await this.restaurantRepo.save(restaurant);

    await this.redisService.del(this.cacheKey(id));
    await this.searchService.indexRestaurant(saved);

    await this.kafkaService.publish('restaurant.status.changed', {
      restaurantId: id,
      isOpen: saved.isOpen,
    }, id);

    return saved;
  }

  async activateRestaurant(id: string): Promise<Restaurant> {
    const restaurant = await this.restaurantRepo.findOne({ where: { id } });
    if (!restaurant) throw new NotFoundException('Restaurant not found.');

    restaurant.isActive = true;
    const saved = await this.restaurantRepo.save(restaurant);

    await this.redisService.del(this.cacheKey(id));
    await this.searchService.indexRestaurant(saved);

    return saved;
  }

  // ─── Menu Categories ───────────────────────────────────────────────────────

  async getMenu(restaurantId: string) {
    const cacheKey = this.menuCacheKey(restaurantId);
    const cached = await this.redisService.getJson(cacheKey);
    if (cached) return cached;

    // Ensure restaurant is active
    await this.findById(restaurantId);

    const categories = await this.categoryRepo.find({
      where: { restaurantId, isActive: true },
      relations: ['items'],
      order: {
        sortOrder: 'ASC',
        items: { sortOrder: 'ASC' },
      },
    });

    // Filter items to only available ones
    const menu = categories.map((cat) => ({
      ...cat,
      items: cat.items.filter((item) => item.isAvailable),
    }));

    await this.redisService.setJson(cacheKey, menu, RESTAURANT_CACHE_TTL);
    return menu;
  }

  async createCategory(
    restaurantId: string,
    ownerId: string,
    dto: CreateMenuCategoryDto,
  ): Promise<MenuCategory> {
    await this.assertOwner(restaurantId, ownerId);

    const category = this.categoryRepo.create({
      restaurantId,
      ...dto,
      sortOrder: dto.sortOrder ?? 0,
    });

    const saved = await this.categoryRepo.save(category);
    await this.redisService.del(this.menuCacheKey(restaurantId));
    return saved;
  }

  async updateCategory(
    restaurantId: string,
    categoryId: string,
    ownerId: string,
    dto: UpdateMenuCategoryDto,
  ): Promise<MenuCategory> {
    await this.assertOwner(restaurantId, ownerId);

    const category = await this.categoryRepo.findOne({
      where: { id: categoryId, restaurantId },
    });

    if (!category) throw new NotFoundException('Category not found.');

    Object.assign(category, dto);
    const saved = await this.categoryRepo.save(category);
    await this.redisService.del(this.menuCacheKey(restaurantId));
    return saved;
  }

  // ─── Menu Items ────────────────────────────────────────────────────────────

  async createMenuItem(
    restaurantId: string,
    ownerId: string,
    dto: CreateMenuItemDto,
  ): Promise<MenuItem> {
    await this.assertOwner(restaurantId, ownerId);

    const item = this.menuItemRepo.create({
      restaurantId,
      ...dto,
      sortOrder: dto.sortOrder ?? 0,
    });

    const saved = await this.menuItemRepo.save(item);
    await this.redisService.del(this.menuCacheKey(restaurantId));

    this.logger.log(`Menu item created: ${saved.id} for restaurant ${restaurantId}`, 'RestaurantsService');
    return saved;
  }

  async updateMenuItem(
    itemId: string,
    ownerId: string,
    dto: UpdateMenuItemDto,
  ): Promise<MenuItem> {
    const item = await this.menuItemRepo.findOne({ where: { id: itemId } });
    if (!item) throw new NotFoundException('Menu item not found.');

    await this.assertOwner(item.restaurantId, ownerId);

    Object.assign(item, dto);
    const saved = await this.menuItemRepo.save(item);
    await this.redisService.del(this.menuCacheKey(item.restaurantId));
    return saved;
  }

  async updateStock(
    itemId: string,
    ownerId: string,
    dto: UpdateStockDto,
  ): Promise<MenuItem> {
    const item = await this.menuItemRepo.findOne({ where: { id: itemId } });
    if (!item) throw new NotFoundException('Menu item not found.');

    await this.assertOwner(item.restaurantId, ownerId);

    if (dto.stockCount !== undefined) item.stockCount = dto.stockCount;
    if (dto.isAvailable !== undefined) item.isAvailable = dto.isAvailable;

    const saved = await this.menuItemRepo.save(item);
    await this.redisService.del(this.menuCacheKey(item.restaurantId));
    return saved;
  }

  async deleteMenuItem(itemId: string, ownerId: string): Promise<void> {
    const item = await this.menuItemRepo.findOne({ where: { id: itemId } });
    if (!item) throw new NotFoundException('Menu item not found.');

    await this.assertOwner(item.restaurantId, ownerId);
    await this.menuItemRepo.remove(item);
    await this.redisService.del(this.menuCacheKey(item.restaurantId));
  }

  // ─── Reviews ───────────────────────────────────────────────────────────────

  async getReviews(restaurantId: string, page = 1, limit = 10) {
    await this.findById(restaurantId);

    const [reviews, total] = await this.reviewRepo.findAndCount({
      where: { restaurantId },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return { data: reviews, total, page, limit, pages: Math.ceil(total / limit) };
  }

  async createReview(
    restaurantId: string,
    customerId: string,
    orderId: string,
    dto: CreateReviewDto,
  ): Promise<RestaurantReview> {
    // Ensure restaurant exists
    await this.findById(restaurantId);

    // Check review for this order already exists
    const exists = await this.reviewRepo.findOne({ where: { orderId } });
    if (exists) {
      throw new ConflictException('You have already reviewed this order.');
    }

    const review = this.reviewRepo.create({
      restaurantId,
      customerId,
      orderId,
      ...dto,
    });

    const saved = await this.reviewRepo.save(review);

    // Recalculate restaurant average rating
    await this.recalculateRating(restaurantId);

    // Publish Kafka event
    await this.kafkaService.publish('review.created', {
      reviewId: saved.id,
      restaurantId,
      customerId,
      rating: saved.rating,
    }, restaurantId);

    return saved;
  }

  async replyToReview(
    reviewId: string,
    ownerId: string,
    dto: ReplyToReviewDto,
  ): Promise<RestaurantReview> {
    const review = await this.reviewRepo.findOne({ where: { id: reviewId } });
    if (!review) throw new NotFoundException('Review not found.');

    await this.assertOwner(review.restaurantId, ownerId);

    if (review.ownerReply) {
      throw new ConflictException('You have already replied to this review.');
    }

    review.ownerReply = dto.ownerReply;
    return this.reviewRepo.save(review);
  }

  // ─── Nearby Search (Postgres fallback) ────────────────────────────────────

  async findNearby(lat: number, lng: number, radiusKm = 10): Promise<Restaurant[]> {
    // Haversine formula fallback (in production, use PostGIS)
    const radiusDeg = radiusKm / 111.0;

    return this.restaurantRepo.find({
      where: {
        isActive: true,
        isOpen: true,
      },
    }).then((restaurants) =>
      restaurants.filter((r) => {
        const dlat = Number(r.latitude) - lat;
        const dlng = Number(r.longitude) - lng;
        const dist = Math.sqrt(dlat * dlat + dlng * dlng);
        return dist <= radiusDeg;
      }),
    );
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────

  private async assertOwner(restaurantId: string, ownerId: string): Promise<void> {
    const restaurant = await this.restaurantRepo.findOne({ where: { id: restaurantId } });
    if (!restaurant) throw new NotFoundException('Restaurant not found.');
    if (restaurant.ownerId !== ownerId) {
      throw new ForbiddenException('You do not own this restaurant.');
    }
  }

  private async recalculateRating(restaurantId: string): Promise<void> {
    const result = await this.reviewRepo
      .createQueryBuilder('r')
      .select('AVG(r.rating)', 'avg')
      .addSelect('COUNT(r.id)', 'count')
      .where('r.restaurant_id = :restaurantId', { restaurantId })
      .getRawOne<{ avg: string; count: string }>();

    const avg = parseFloat(result?.avg ?? '0');
    const count = parseInt(result?.count ?? '0', 10);

    await this.restaurantRepo.update(restaurantId, {
      averageRating: Math.round(avg * 100) / 100,
      totalReviews: count,
    });

    // Update in Elasticsearch too
    await this.searchService.updateRating(restaurantId, avg, count);

    // Invalidate cache
    await this.redisService.del(this.cacheKey(restaurantId));
  }
}
