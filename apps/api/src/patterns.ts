/** Strategy: price components remain independent of booking orchestration. */
export interface PricingStrategy {
  apply(amount: number): number;
}
export class SeasonalPricing implements PricingStrategy {
  constructor(private multiplier: number) {}
  apply(amount: number) {
    return amount * this.multiplier;
  }
}
export class LongStayDiscount implements PricingStrategy {
  constructor(
    private days: number,
    private percent: number,
  ) {}
  apply(amount: number) {
    return this.days >= 7 ? Math.round((amount * this.percent) / 100) : 0;
  }
}
/** Factory: restrict simulated payment methods to supported implementations. */
export class PaymentFactory {
  static create(method: string) {
    if (!['cash', 'bank_transfer', 'card', 'wallet'].includes(method))
      throw Error('Select a payment method.');
    return { method, simulated: true, status: 'recorded' };
  }
}
export class VehicleFactory {
  static category(type: string) {
    const categories: Record<string, { seats: number; transmission: string }> = {
      Sedan: { seats: 5, transmission: 'Automatic' },
      SUV: { seats: 7, transmission: 'Automatic' },
      Van: { seats: 11, transmission: 'Automatic' },
      Hatchback: { seats: 5, transmission: 'Automatic' },
    };
    if (!categories[type]) throw Error('Unknown vehicle type.');
    return categories[type];
  }
}
/** Observer: domain events notify independent subscribers synchronously before save. */
export type BookingEvent = {
  id: string;
  userId: string;
  bookingId: string;
  message: string;
  created: string;
};
export class BookingEvents {
  private observers: ((event: BookingEvent) => void)[] = [];
  subscribe(observer: (event: BookingEvent) => void) {
    this.observers.push(observer);
  }
  publish(event: BookingEvent) {
    for (const observer of this.observers) observer(event);
  }
}
