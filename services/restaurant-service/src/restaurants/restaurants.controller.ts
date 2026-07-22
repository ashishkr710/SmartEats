import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
  UseGuards,
  HttpCode,
  HttpStatus,
  Optional,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { RestaurantsService } from './restaurants.service';
import { CreateRestaurantDto } from './dto/create-restaurant.dto';
import { UpdateRestaurantDto } from './dto/update-restaurant.dto';
import { SearchRestaurantsDto } from './dto/search-restaurants.dto';
import { CreateMenuCategoryDto, UpdateMenuCategoryDto } from './dto/create-menu-category.dto';
import { CreateMenuItemDto, UpdateMenuItemDto, UpdateStockDto } from './dto/create-menu-item.dto';
import { CreateReviewDto, ReplyToReviewDto } from './dto/create-review.dto';
import { JwtAuthGuard } from '../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../shared/guards/roles.guard';
import { Roles } from '../shared/decorators/roles.decorator';
import { CurrentUser } from '../shared/decorators/current-user.decorator';
import type { JwtPayload } from '../shared/interfaces/jwt-payload.interface';

// ─── Restaurants Controller ────────────────────────────────────────────────────

@ApiTags('restaurants')
@Controller({ path: 'restaurants', version: '1' })
export class RestaurantsController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  // ─── Public Endpoints ────────────────────────────────────────────────────

  @Get()
  @ApiOperation({ summary: 'Search restaurants with filters (Elasticsearch-backed)' })
  @ApiResponse({ status: 200, description: 'Paginated list of restaurants' })
  search(@Query() dto: SearchRestaurantsDto) {
    return this.restaurantsService.findAll(dto);
  }

  @Get('nearby')
  @ApiOperation({ summary: 'Find nearby open restaurants using geo search' })
  @ApiQuery({ name: 'lat', type: Number, example: 12.9716 })
  @ApiQuery({ name: 'lng', type: Number, example: 77.5946 })
  @ApiQuery({ name: 'radius', type: Number, required: false, example: 5 })
  findNearby(
    @Query('lat') lat: string,
    @Query('lng') lng: string,
    @Query('radius') radius?: string,
  ) {
    return this.restaurantsService.findNearby(
      parseFloat(lat),
      parseFloat(lng),
      radius ? parseFloat(radius) : 10,
    );
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Get restaurant by slug (Redis-cached)' })
  @ApiParam({ name: 'slug', example: 'the-spice-garden' })
  @ApiResponse({ status: 200, description: 'Restaurant details' })
  @ApiResponse({ status: 404, description: 'Not found' })
  findBySlug(@Param('slug') slug: string) {
    return this.restaurantsService.findBySlug(slug);
  }

  @Get(':id/menu')
  @ApiOperation({ summary: 'Get full restaurant menu (Redis-cached)' })
  @ApiParam({ name: 'id', description: 'Restaurant UUID' })
  getMenu(@Param('id', ParseUUIDPipe) id: string) {
    return this.restaurantsService.getMenu(id);
  }

  @Get(':id/reviews')
  @ApiOperation({ summary: 'Get restaurant reviews (paginated)' })
  @ApiParam({ name: 'id', description: 'Restaurant UUID' })
  @ApiQuery({ name: 'page', type: Number, required: false })
  @ApiQuery({ name: 'limit', type: Number, required: false })
  getReviews(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.restaurantsService.getReviews(
      id,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 10,
    );
  }

  // ─── Owner Endpoints ──────────────────────────────────────────────────────

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new restaurant listing' })
  @ApiResponse({ status: 201, description: 'Restaurant created (pending admin approval)' })
  createRestaurant(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateRestaurantDto,
  ) {
    return this.restaurantsService.createRestaurant(user.sub, dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update restaurant details' })
  @ApiParam({ name: 'id', description: 'Restaurant UUID' })
  updateRestaurant(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRestaurantDto,
  ) {
    return this.restaurantsService.updateRestaurant(id, user.sub, user.role, dto);
  }

  @Patch(':id/toggle-status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RESTAURANT_OWNER')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Toggle restaurant open/closed status' })
  @ApiParam({ name: 'id', description: 'Restaurant UUID' })
  toggleOpenStatus(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.restaurantsService.toggleOpenStatus(id, user.sub);
  }

  // ─── Admin Endpoints ──────────────────────────────────────────────────────

  @Patch(':id/activate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Approve and activate a restaurant (Admin only)' })
  @ApiParam({ name: 'id', description: 'Restaurant UUID' })
  activateRestaurant(@Param('id', ParseUUIDPipe) id: string) {
    return this.restaurantsService.activateRestaurant(id);
  }

  // ─── Category Management ─────────────────────────────────────────────────

  @Post(':id/categories')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add a menu category' })
  @ApiParam({ name: 'id', description: 'Restaurant UUID' })
  createCategory(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateMenuCategoryDto,
  ) {
    return this.restaurantsService.createCategory(id, user.sub, dto);
  }

  @Patch(':id/categories/:categoryId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a menu category' })
  updateCategory(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('categoryId', ParseUUIDPipe) categoryId: string,
    @Body() dto: UpdateMenuCategoryDto,
  ) {
    return this.restaurantsService.updateCategory(id, categoryId, user.sub, dto);
  }

  // ─── Menu Item Management ─────────────────────────────────────────────────

  @Post(':id/menu-items')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add a menu item to the restaurant' })
  @ApiParam({ name: 'id', description: 'Restaurant UUID' })
  createMenuItem(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateMenuItemDto,
  ) {
    return this.restaurantsService.createMenuItem(id, user.sub, dto);
  }

  // ─── Reviews ─────────────────────────────────────────────────────────────

  @Post(':id/reviews')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CUSTOMER')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Submit a review (post-delivery only)' })
  @ApiParam({ name: 'id', description: 'Restaurant UUID' })
  createReview(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateReviewDto & { orderId: string },
  ) {
    return this.restaurantsService.createReview(id, user.sub, dto.orderId, dto);
  }
}

// ─── Menu Items Controller ─────────────────────────────────────────────────────

@ApiTags('menu-items')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'menu-items', version: '1' })
export class MenuItemsController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  @Patch(':id')
  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @ApiOperation({ summary: 'Update a menu item' })
  @ApiParam({ name: 'id', description: 'Menu item UUID' })
  updateMenuItem(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMenuItemDto,
  ) {
    return this.restaurantsService.updateMenuItem(id, user.sub, dto);
  }

  @Patch(':id/stock')
  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @ApiOperation({ summary: 'Update menu item stock and availability' })
  @ApiParam({ name: 'id', description: 'Menu item UUID' })
  updateStock(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStockDto,
  ) {
    return this.restaurantsService.updateStock(id, user.sub, dto);
  }

  @Delete(':id')
  @Roles('RESTAURANT_OWNER', 'ADMIN')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a menu item' })
  @ApiParam({ name: 'id', description: 'Menu item UUID' })
  deleteMenuItem(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.restaurantsService.deleteMenuItem(id, user.sub);
  }
}

// ─── Reviews Controller (reply endpoint) ──────────────────────────────────────

@ApiTags('reviews')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'reviews', version: '1' })
export class ReviewsController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  @Patch(':id/reply')
  @Roles('RESTAURANT_OWNER')
  @ApiOperation({ summary: 'Owner reply to a review' })
  @ApiParam({ name: 'id', description: 'Review UUID' })
  replyToReview(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReplyToReviewDto,
  ) {
    return this.restaurantsService.replyToReview(id, user.sub, dto);
  }
}
