import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { RabbitmqService } from '../rabbitmq/rabbitmq.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class InventoryService implements OnModuleInit {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    private readonly rabbitmq: RabbitmqService,
    private readonly prisma: PrismaService,
  ) {}

  async onModuleInit() {
    // Tunggu RabbitMQ channel siap sebelum subscribe
    await this.waitForRabbitMQ();

    await this.rabbitmq.subscribe(
      'orders-exchange',
      'order.created',
      'inventory-order-listener',
      (msg) => this.handleOrderCreated(msg),
    );

    this.logger.log('Listening to order.created events');
  }

  private async waitForRabbitMQ(retries = 10, delayMs = 500) {
    for (let i = 0; i < retries; i++) {
      if (this.rabbitmq['channel']) return;
      this.logger.warn(`Waiting for RabbitMQ channel... (${i + 1}/${retries})`);
      await new Promise((r) => setTimeout(r, delayMs));
    }
    throw new Error('RabbitMQ channel not initialized after waiting');
  }

  private async handleOrderCreated(msg: any) {
    this.logger.log(`Received order.created: ${JSON.stringify(msg)}`);

    try {
      const { itemId, quantity, userId } = msg.data;

      const item = await this.prisma.item.findUnique({ where: { itemId } });
      if (!item) {
        this.logger.warn(`Item not found: ${itemId}`);
        await this.rabbitmq.publish('inventory-exchange', 'inventory.failed', {
          event: 'inventory.failed',
          itemId,
          reason: 'Item not found',
        });
        return;
      }

      if (item.stock >= quantity) {
        const updated = await this.prisma.item.update({
          where: { itemId },
          data: { stock: item.stock - quantity },
        });

        this.logger.log(`Stock updated: ${itemId} → ${updated.stock}`);
        await this.rabbitmq.publish('inventory-exchange', 'inventory.updated', {
          event: 'inventory.updated',
          itemId,
          userId,
          newStock: updated.stock,
        });
      } else {
        this.logger.warn(`Not enough stock for ${itemId}`);
        await this.rabbitmq.publish('inventory-exchange', 'inventory.failed', {
          event: 'inventory.failed',
          itemId,
          userId,
          reason: 'Not enough stock',
        });
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Error handling order.created: ${message}`);
    }
  }
}
