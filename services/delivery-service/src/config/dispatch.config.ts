import { registerAs } from '@nestjs/config';
export default registerAs('dispatch', () => ({
  searchRadiusKm: parseFloat(process.env['DISPATCH_SEARCH_RADIUS_KM'] ?? '5'),
  offerTimeoutSec: parseInt(process.env['DISPATCH_OFFER_TIMEOUT_SEC'] ?? '30', 10),
  maxAttempts: parseInt(process.env['DISPATCH_MAX_ATTEMPTS'] ?? '3', 10),
}));
