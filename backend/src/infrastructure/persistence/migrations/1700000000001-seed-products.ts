import { MigrationInterface, QueryRunner } from 'typeorm';

interface SeedProduct {
  slug: string;
  name: string;
  description: string;
  category: string;
  price: number;
  stock: number;
}

/** Prices are in COP; they are stored in cents. */
const PRODUCTS: SeedProduct[] = [
  {
    slug: 'headphones',
    name: 'Aura Wireless Headphones',
    description:
      'Over-ear headphones with active noise cancelling and 30 hours of battery.',
    category: 'audio',
    price: 349_900,
    stock: 12,
  },
  {
    slug: 'earbuds',
    name: 'Pulse True Wireless Earbuds',
    description:
      'Sweat resistant earbuds with a pocket charging case and touch controls.',
    category: 'audio',
    price: 189_900,
    stock: 25,
  },
  {
    slug: 'speaker',
    name: 'Boom Portable Speaker',
    description:
      'Waterproof bluetooth speaker with deep bass and 12 hours of playtime.',
    category: 'audio',
    price: 229_900,
    stock: 8,
  },
  {
    slug: 'smartwatch',
    name: 'Orbit Smartwatch',
    description:
      'Tracks heart rate, sleep and workouts. AMOLED display and 7 day battery.',
    category: 'wearables',
    price: 459_900,
    stock: 10,
  },
  {
    slug: 'fitness-band',
    name: 'Stride Fitness Band',
    description:
      'Slim activity tracker with step counter, notifications and water resistance.',
    category: 'wearables',
    price: 129_900,
    stock: 30,
  },
  {
    slug: 'keyboard',
    name: 'Tactile Mechanical Keyboard',
    description:
      'Compact 75% layout with hot-swappable switches and white backlight.',
    category: 'accessories',
    price: 279_900,
    stock: 15,
  },
  {
    slug: 'mouse',
    name: 'Glide Ergonomic Mouse',
    description:
      'Silent wireless mouse with adjustable DPI and a rechargeable battery.',
    category: 'accessories',
    price: 99_900,
    stock: 40,
  },
  {
    slug: 'power-bank',
    name: 'Volt 20000 Power Bank',
    description:
      'Fast charging 20,000 mAh battery with two USB-C ports and LED indicator.',
    category: 'accessories',
    price: 149_900,
    stock: 3,
  },
  {
    slug: 'backpack',
    name: 'Nomad Laptop Backpack',
    description:
      'Water repellent backpack with padded 16 inch laptop sleeve and USB port.',
    category: 'accessories',
    price: 169_900,
    stock: 18,
  },
  {
    slug: 'lamp',
    name: 'Halo Smart Desk Lamp',
    description:
      'Dimmable LED lamp with warm and cool modes and wireless phone charging.',
    category: 'home',
    price: 139_900,
    stock: 20,
  },
  {
    slug: 'coffee-maker',
    name: 'Brew Compact Coffee Maker',
    description:
      'Programmable drip coffee maker for 6 cups with reusable filter.',
    category: 'home',
    price: 199_900,
    stock: 6,
  },
  {
    slug: 'camera',
    name: 'Snap Instant Camera',
    description:
      'Point and shoot instant camera with automatic exposure and selfie mirror.',
    category: 'home',
    price: 389_900,
    stock: 0,
  },
];

export class SeedProducts1700000000001 implements MigrationInterface {
  name = 'SeedProducts1700000000001';

  async up(queryRunner: QueryRunner): Promise<void> {
    for (const product of PRODUCTS) {
      await queryRunner.query(
        `INSERT INTO products
           (id, name, description, category, price_in_cents, currency, stock, image_url)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, 'COP', $5, $6)`,
        [
          product.name,
          product.description,
          product.category,
          product.price * 100,
          product.stock,
          `/images/products/${product.slug}.svg`,
        ],
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM products`);
  }
}
