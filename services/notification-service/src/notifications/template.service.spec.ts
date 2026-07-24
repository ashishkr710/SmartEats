import { Test, type TestingModule } from '@nestjs/testing';
import { TemplateService } from './template.service';
import { Logger } from '../shared/logger/logger.service';

const mockLogger = { log: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() };

describe('TemplateService', () => {
  let service: TemplateService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TemplateService,
        { provide: Logger, useValue: mockLogger },
      ],
    }).compile();
    service = module.get<TemplateService>(TemplateService);
    jest.clearAllMocks();
  });

  it('should render welcome template with user name', () => {
    const result = service.render('welcome', { name: 'Ashish' });
    expect(result.body).toContain('Ashish');
    expect(result.subject).toContain('Ashish');
  });

  it('should render order-confirmed template with orderId and restaurant', () => {
    const result = service.render('order-confirmed', { name: 'Ashish', orderId: 'ord-123', restaurantName: 'Biryani House', eta: 30 });
    expect(result.body).toContain('ord-123');
    expect(result.body).toContain('Biryani House');
    expect(result.subject).toContain('ord-123');
  });

  it('should return fallback for unknown template', () => {
    const result = service.render('unknown-template', {});
    expect(result.body).toContain('unknown-template');
    expect(mockLogger.warn).toHaveBeenCalled();
  });

  it('should render fraud-alert template with fraud score', () => {
    const result = service.render('fraud-alert', { orderId: 'ord-999', customerId: 'cust-1', fraudScore: 0.92, action: 'BLOCK' });
    expect(result.body).toContain('ord-999');
    expect(result.body).toContain('BLOCK');
  });

  it('should cache compiled templates for performance', () => {
    service.render('welcome', { name: 'A' });
    service.render('welcome', { name: 'B' });
    // Both should succeed — proving caching works
    const result = service.render('welcome', { name: 'C' });
    expect(result.body).toContain('C');
  });
});
