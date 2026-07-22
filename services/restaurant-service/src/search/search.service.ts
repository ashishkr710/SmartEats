import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from '@elastic/elasticsearch';
import { Logger } from '../shared/logger/logger.service';
import type { Restaurant } from '../restaurants/entities/restaurant.entity';
import type { SearchRestaurantsDto } from '../restaurants/dto/search-restaurants.dto';

interface RestaurantDocument {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  cuisineTypes: string[];
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  isActive: boolean;
  isOpen: boolean;
  isVeg: boolean;
  deliveryFee: number;
  minOrderAmount: number;
  avgDeliveryTime: number;
  averageRating: number;
  totalReviews: number;
  tags: string[];
  logoUrl: string | null;
  coverImageUrl: string | null;
  updatedAt: string;
}

interface SearchHit {
  _id: string;
  _source: RestaurantDocument;
  _score: number | null;
  sort?: unknown[];
}

interface SearchResponse {
  hits: {
    total: { value: number };
    hits: SearchHit[];
  };
}

export interface PaginatedRestaurants {
  data: RestaurantDocument[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

@Injectable()
export class SearchService implements OnModuleInit {
  private client!: Client;
  private readonly indexName: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly logger: Logger,
  ) {
    this.indexName =
      this.configService.get<string>('elasticsearch.restaurantsIndex') ??
      'smarteats_restaurants';
  }

  async onModuleInit(): Promise<void> {
    const url =
      this.configService.get<string>('elasticsearch.url') ?? 'http://localhost:9200';
    const username = this.configService.get<string>('elasticsearch.username') ?? '';
    const password = this.configService.get<string>('elasticsearch.password') ?? '';

    this.client = new Client({
      node: url,
      ...(username && password
        ? { auth: { username, password } }
        : {}),
    });

    try {
      await this.ensureIndex();
    } catch (error) {
      this.logger.warn(
        `Elasticsearch not available: ${(error as Error).message}. Search will be degraded.`,
        'SearchService',
      );
    }
  }

  private async ensureIndex(): Promise<void> {
    const exists = await this.client.indices.exists({ index: this.indexName });
    if (!exists) {
      await this.client.indices.create({
        index: this.indexName,
        body: {
          settings: {
            number_of_shards: 1,
            number_of_replicas: 0,
            analysis: {
              analyzer: {
                restaurant_analyzer: {
                  type: 'custom',
                  tokenizer: 'standard',
                  filter: ['lowercase', 'asciifolding', 'stop'],
                },
              },
            },
          },
          mappings: {
            properties: {
              id: { type: 'keyword' },
              name: { type: 'text', analyzer: 'restaurant_analyzer', boost: 3 },
              slug: { type: 'keyword' },
              description: { type: 'text', analyzer: 'restaurant_analyzer' },
              cuisineTypes: { type: 'keyword' },
              city: { type: 'keyword' },
              state: { type: 'keyword' },
              location: { type: 'geo_point' },
              isActive: { type: 'boolean' },
              isOpen: { type: 'boolean' },
              isVeg: { type: 'boolean' },
              deliveryFee: { type: 'float' },
              minOrderAmount: { type: 'float' },
              avgDeliveryTime: { type: 'integer' },
              averageRating: { type: 'float' },
              totalReviews: { type: 'integer' },
              tags: { type: 'keyword' },
              updatedAt: { type: 'date' },
            },
          },
        },
      });
      this.logger.log(`Created Elasticsearch index: ${this.indexName}`, 'SearchService');
    }
  }

  /**
   * Index or update a restaurant document in Elasticsearch.
   */
  async indexRestaurant(restaurant: Restaurant): Promise<void> {
    const doc: RestaurantDocument & { location: { lat: number; lon: number } } = {
      id: restaurant.id,
      name: restaurant.name,
      slug: restaurant.slug,
      description: restaurant.description,
      cuisineTypes: restaurant.cuisineTypes,
      city: restaurant.city,
      state: restaurant.state,
      latitude: restaurant.latitude,
      longitude: restaurant.longitude,
      location: { lat: restaurant.latitude, lon: restaurant.longitude },
      isActive: restaurant.isActive,
      isOpen: restaurant.isOpen,
      isVeg: restaurant.isVeg,
      deliveryFee: restaurant.deliveryFee,
      minOrderAmount: restaurant.minOrderAmount,
      avgDeliveryTime: restaurant.avgDeliveryTime,
      averageRating: restaurant.averageRating,
      totalReviews: restaurant.totalReviews,
      tags: restaurant.tags,
      logoUrl: restaurant.logoUrl,
      coverImageUrl: restaurant.coverImageUrl,
      updatedAt: restaurant.updatedAt.toISOString(),
    };

    try {
      await this.client.index({
        index: this.indexName,
        id: restaurant.id,
        document: doc,
        refresh: 'wait_for',
      });
    } catch (error) {
      this.logger.error(
        `Failed to index restaurant ${restaurant.id}: ${(error as Error).message}`,
        undefined,
        'SearchService',
      );
    }
  }

  /**
   * Delete a restaurant document from Elasticsearch.
   */
  async deleteRestaurant(restaurantId: string): Promise<void> {
    try {
      await this.client.delete({
        index: this.indexName,
        id: restaurantId,
      });
    } catch {
      // Ignore 404 errors
    }
  }

  /**
   * Full-featured restaurant search with geo, filters, and sorting.
   */
  async searchRestaurants(dto: SearchRestaurantsDto): Promise<PaginatedRestaurants> {
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 20;
    const from = (page - 1) * limit;

    // Build the query
    const mustClauses: object[] = [{ term: { isActive: true } }];
    const filterClauses: object[] = [];

    if (dto.q) {
      mustClauses.push({
        multi_match: {
          query: dto.q,
          fields: ['name^3', 'description', 'cuisineTypes', 'tags'],
          fuzziness: 'AUTO',
          type: 'best_fields',
        },
      });
    }

    if (dto.cuisine) {
      filterClauses.push({ term: { cuisineTypes: dto.cuisine.toUpperCase() } });
    }

    if (dto.isVeg === true) {
      filterClauses.push({ term: { isVeg: true } });
    }

    if (dto.isOpen === true) {
      filterClauses.push({ term: { isOpen: true } });
    }

    if (dto.maxDeliveryFee !== undefined) {
      filterClauses.push({ range: { deliveryFee: { lte: dto.maxDeliveryFee } } });
    }

    if (dto.minRating !== undefined) {
      filterClauses.push({ range: { averageRating: { gte: dto.minRating } } });
    }

    // Geo filter
    if (dto.lat !== undefined && dto.lng !== undefined) {
      const radius = dto.radius ?? 10;
      filterClauses.push({
        geo_distance: {
          distance: `${radius}km`,
          location: { lat: dto.lat, lon: dto.lng },
        },
      });
    }

    // Sorting
    const sort: any[] = [];
    if (dto.sortBy === 'rating') {
      sort.push({ averageRating: { order: 'desc' } });
    } else if (dto.sortBy === 'delivery_time') {
      sort.push({ avgDeliveryTime: { order: 'asc' } });
    } else if (dto.sortBy === 'distance' && dto.lat !== undefined && dto.lng !== undefined) {
      sort.push({
        _geo_distance: {
          location: { lat: dto.lat, lon: dto.lng },
          order: 'asc',
          unit: 'km',
        },
      });
    } else {
      sort.push('_score');
    }

    try {
      const result = await this.client.search<SearchResponse>({
        index: this.indexName,
        from,
        size: limit,
        query: {
          bool: {
            must: mustClauses.length > 0 ? mustClauses : [{ match_all: {} }],
            filter: filterClauses,
          },
        },
        sort,
      });

      const hits = (result.hits?.hits ?? []) as unknown as SearchHit[];
      const total = (result.hits?.total as { value: number })?.value ?? 0;

      return {
        data: hits.map((h) => h._source),
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      };
    } catch (error) {
      this.logger.error(
        `Elasticsearch search failed: ${(error as Error).message}`,
        undefined,
        'SearchService',
      );
      // Return empty on ES failure — fallback to Postgres would be added in production
      return { data: [], total: 0, page, limit, pages: 0 };
    }
  }

  /**
   * Update rating in Elasticsearch after a new review.
   */
  async updateRating(restaurantId: string, newRating: number, totalReviews: number): Promise<void> {
    try {
      await this.client.update({
        index: this.indexName,
        id: restaurantId,
        doc: { averageRating: newRating, totalReviews },
        refresh: 'wait_for',
      });
    } catch (error) {
      this.logger.warn(
        `Failed to update rating in ES for ${restaurantId}: ${(error as Error).message}`,
        'SearchService',
      );
    }
  }
}
