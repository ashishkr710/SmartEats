import {
  Controller,
  Get,
  Patch,
  Post,
  Delete,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { CreateAddressDto } from './dto/create-address.dto';
import { UpdateAddressDto } from './dto/update-address.dto';
import { UpdateDriverStatusDto, UpdateDriverProfileDto } from './dto/update-driver.dto';
import { JwtAuthGuard } from '../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../shared/guards/roles.guard';
import { Roles } from '../shared/decorators/roles.decorator';
import { CurrentUser } from '../shared/decorators/current-user.decorator';
import type { JwtPayload } from '../shared/interfaces/jwt-payload.interface';

@ApiTags('users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'users', version: '1' })
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // ─── Profile Endpoints ────────────────────────────────────────────────────

  @Get('me')
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({ status: 200, description: 'Profile returned' })
  getMyProfile(@CurrentUser() user: JwtPayload) {
    return this.usersService.getMyProfile(user.sub);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update current user profile' })
  @ApiResponse({ status: 200, description: 'Profile updated' })
  updateMyProfile(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateMyProfile(user.sub, dto);
  }

  // ─── Admin Endpoints ──────────────────────────────────────────────────────

  @Get(':id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Get any user profile (Admin only)' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'Profile returned' })
  @ApiResponse({ status: 404, description: 'User not found' })
  getProfileById(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.getProfileById(id);
  }

  @Patch(':id/status')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Activate or suspend a user (Admin only)' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'Status updated' })
  updateUserStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { isActive: boolean },
  ) {
    return this.usersService.updateUserStatus(id, body.isActive);
  }

  // ─── Delivery Addresses ───────────────────────────────────────────────────

  @Get('me/addresses')
  @Roles('CUSTOMER')
  @ApiOperation({ summary: 'Get all delivery addresses' })
  getAddresses(@CurrentUser() user: JwtPayload) {
    return this.usersService.getAddresses(user.sub);
  }

  @Post('me/addresses')
  @Roles('CUSTOMER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add a new delivery address' })
  @ApiResponse({ status: 201, description: 'Address added' })
  addAddress(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateAddressDto,
  ) {
    return this.usersService.addAddress(user.sub, dto);
  }

  @Patch('me/addresses/:addressId')
  @Roles('CUSTOMER')
  @ApiOperation({ summary: 'Update a delivery address' })
  @ApiParam({ name: 'addressId', description: 'Address UUID' })
  updateAddress(
    @CurrentUser() user: JwtPayload,
    @Param('addressId', ParseUUIDPipe) addressId: string,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.usersService.updateAddress(user.sub, addressId, dto);
  }

  @Delete('me/addresses/:addressId')
  @Roles('CUSTOMER')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a delivery address' })
  @ApiParam({ name: 'addressId', description: 'Address UUID' })
  deleteAddress(
    @CurrentUser() user: JwtPayload,
    @Param('addressId', ParseUUIDPipe) addressId: string,
  ) {
    return this.usersService.deleteAddress(user.sub, addressId);
  }

  // ─── Favorite Restaurants ─────────────────────────────────────────────────

  @Get('me/favorites')
  @Roles('CUSTOMER')
  @ApiOperation({ summary: 'Get favorite restaurants' })
  getFavorites(@CurrentUser() user: JwtPayload) {
    return this.usersService.getFavorites(user.sub);
  }

  @Post('me/favorites/:restaurantId')
  @Roles('CUSTOMER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add restaurant to favorites' })
  @ApiParam({ name: 'restaurantId', description: 'Restaurant UUID' })
  addFavorite(
    @CurrentUser() user: JwtPayload,
    @Param('restaurantId', ParseUUIDPipe) restaurantId: string,
  ) {
    return this.usersService.addFavorite(user.sub, restaurantId);
  }

  @Delete('me/favorites/:restaurantId')
  @Roles('CUSTOMER')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove restaurant from favorites' })
  @ApiParam({ name: 'restaurantId', description: 'Restaurant UUID' })
  removeFavorite(
    @CurrentUser() user: JwtPayload,
    @Param('restaurantId', ParseUUIDPipe) restaurantId: string,
  ) {
    return this.usersService.removeFavorite(user.sub, restaurantId);
  }

  // ─── AI Taste Profile ─────────────────────────────────────────────────────

  @Get('me/ai-profile')
  @Roles('CUSTOMER')
  @ApiOperation({ summary: 'Get AI-generated taste profile' })
  @ApiResponse({ status: 200, description: 'AI taste profile returned' })
  getAiProfile(@CurrentUser() user: JwtPayload) {
    return this.usersService.getAiTasteProfile(user.sub);
  }
}

// ─── Driver Controller ─────────────────────────────────────────────────────

@ApiTags('drivers')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'drivers', version: '1' })
export class DriversController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me/status')
  @Roles('DRIVER')
  @ApiOperation({ summary: 'Get driver availability status and location' })
  getDriverStatus(@CurrentUser() user: JwtPayload) {
    return this.usersService.getDriverStatus(user.sub);
  }

  @Patch('me/status')
  @Roles('DRIVER')
  @ApiOperation({ summary: 'Update driver availability and GPS location' })
  updateDriverStatus(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateDriverStatusDto,
  ) {
    return this.usersService.updateDriverStatus(user.sub, dto);
  }

  @Patch('me/profile')
  @Roles('DRIVER')
  @ApiOperation({ summary: 'Update driver vehicle information' })
  updateDriverProfile(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateDriverProfileDto,
  ) {
    return this.usersService.updateDriverProfile(user.sub, dto);
  }
}
