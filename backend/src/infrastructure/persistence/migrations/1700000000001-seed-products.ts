import { MigrationInterface, QueryRunner } from 'typeorm';

interface SeedProduct {
  /** Id of a free-to-use photo hosted by Unsplash. */
  photo: string;
  name: string;
  description: string;
  category: string;
  price: number;
  stock: number;
}

const PHOTO_HOST = 'https://images.unsplash.com/photo-';

/** Prices are in COP; they are stored in cents. */
const PRODUCTS: SeedProduct[] = [
  {
    photo: '1538481199705-c710c4e965fc',
    name: 'Spectra RGB Mechanical Keyboard',
    description:
      'Full-size mechanical keyboard with linear switches, per-key RGB and an aluminium top plate.',
    category: 'peripherals',
    price: 389_900,
    stock: 15,
  },
  {
    photo: '1612198188060-c7c2a3b66eae',
    name: 'Phantom 60 Compact Keyboard',
    description:
      'Hot-swappable 60% keyboard with ice-blue backlight and a detachable USB-C cable.',
    category: 'peripherals',
    price: 279_900,
    stock: 22,
  },
  {
    photo: '1771444700533-ff7aa34d29fe',
    name: 'Wraith Ultralight Mouse',
    description:
      'Honeycomb shell of only 58 g, 26K optical sensor and a flexible paracord cable.',
    category: 'peripherals',
    price: 219_900,
    stock: 30,
  },
  {
    photo: '1629429408209-1f912961dbd8',
    name: 'Glitch RGB Gaming Mouse',
    description:
      'Ergonomic mouse with seven programmable buttons, adjustable DPI and RGB side lighting.',
    category: 'peripherals',
    price: 149_900,
    stock: 40,
  },
  {
    photo: '1616071358409-ef30a44a90bb',
    name: 'Gridline XL Desk Mat',
    description:
      'Extended 90 x 40 cm cloth mat with stitched edges and a non-slip rubber base.',
    category: 'peripherals',
    price: 89_900,
    stock: 50,
  },
  {
    photo: '1612287230202-1ff1d85d1bdf',
    name: 'Neon Wireless Controller',
    description:
      'Bluetooth controller with hall-effect sticks, rumble triggers and 30 hours of battery.',
    category: 'peripherals',
    price: 289_900,
    stock: 18,
  },
  {
    photo: '1552820728-8b83bb6b773f',
    name: 'Onyx Pro Controller',
    description:
      'Tournament controller with back paddles, trigger stops and swappable thumbsticks.',
    category: 'peripherals',
    price: 379_900,
    stock: 4,
  },
  {
    photo: '1610041321327-b794c052db27',
    name: 'Banshee 7.1 Gaming Headset',
    description:
      'Closed-back headset with virtual 7.1 surround, memory foam pads and a noise-cancelling mic.',
    category: 'audio',
    price: 349_900,
    stock: 12,
  },
  {
    photo: '1606220588913-b3aacb4d2f46',
    name: 'Pulse Low-Latency Earbuds',
    description:
      'True wireless earbuds with a 40 ms game mode, touch controls and a pocket charging case.',
    category: 'audio',
    price: 259_900,
    stock: 25,
  },
  {
    photo: '1478737270239-2f02b77fc618',
    name: 'Oracle Studio Microphone',
    description:
      'USB condenser microphone with cardioid pickup, shock mount and tap-to-mute.',
    category: 'audio',
    price: 429_900,
    stock: 9,
  },
  {
    photo: '1626218174358-7769486c4b79',
    name: 'Horizon 27 QHD Gaming Monitor',
    description:
      '27 inch QHD panel at 165 Hz with 1 ms response time and adaptive sync.',
    category: 'hardware',
    price: 1_299_900,
    stock: 8,
  },
  {
    photo: '1603302576837-37561b2e2302',
    name: 'Kitsune 15 Gaming Laptop',
    description:
      '15.6 inch laptop at 144 Hz with a dedicated GPU, 16 GB of RAM and a 1 TB SSD.',
    category: 'hardware',
    price: 5_499_900,
    stock: 5,
  },
  {
    photo: '1660855551740-4474188debdb',
    name: 'Monolith Gaming Tower',
    description:
      'Liquid-cooled desktop with a tempered glass panel, 32 GB of RAM and a 2 TB SSD.',
    category: 'hardware',
    price: 7_899_900,
    stock: 3,
  },
  {
    photo: '1749135583913-5372ea06ee37',
    name: 'Drift Handheld Console',
    description:
      '7 inch handheld that runs your PC library on the go, with a 120 Hz touch screen.',
    category: 'hardware',
    price: 2_199_900,
    stock: 0,
  },
  {
    photo: '1622979135225-d2ba269cf1ac',
    name: 'Mirage VR Headset',
    description:
      'Standalone virtual reality headset with inside-out tracking and two motion controllers.',
    category: 'hardware',
    price: 2_499_900,
    stock: 6,
  },
  {
    photo: '1770195555068-37103df33bf8',
    name: 'Throne Ergonomic Gaming Chair',
    description:
      'Reclining chair with lumbar support, 4D armrests and breathable fabric.',
    category: 'setup',
    price: 1_149_900,
    stock: 7,
  },
  {
    photo: '1623949556303-b0d17d198863',
    name: 'Iris 1080p Streaming Webcam',
    description:
      'Full HD webcam at 60 fps with autofocus, privacy shutter and a monitor clip.',
    category: 'setup',
    price: 319_900,
    stock: 14,
  },
  {
    photo: '1618403323851-ac3d38029495',
    name: 'Aurora Smart LED Strip',
    description:
      'Five metres of addressable RGB lights that sync with your games and music.',
    category: 'setup',
    price: 79_900,
    stock: 60,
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
          `${PHOTO_HOST}${product.photo}`,
        ],
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM products`);
  }
}
