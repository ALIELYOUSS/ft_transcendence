import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcrypt';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const DOMAIN = '@seedsearch.test';
const HOUR = 3600 * 1000;

const cities = [
  { name: 'Casablanca, Morocco', lat: 33.5731, lng: -7.5898 },
  { name: 'Mohammedia, Morocco', lat: 33.6861, lng: -7.383 },
  { name: 'Rabat, Morocco', lat: 34.0209, lng: -6.8416 },
  { name: 'Marrakech, Morocco', lat: 31.6295, lng: -7.9811 },
  { name: 'Fes, Morocco', lat: 34.0181, lng: -5.0078 },
  { name: 'Tangier, Morocco', lat: 35.7595, lng: -5.834 },
];

const pool = [
  'Programming', 'Photography', 'Coffee', 'Sports', 'Music',
  'Travel', 'Gaming', 'Cooking', 'Reading', 'Fitness',
];

const names = [
  'amine', 'salma', 'omar', 'nada', 'youssef', 'imane', 'hamza', 'lina',
  'karim', 'hiba', 'reda', 'aya', 'bilal', 'siham', 'mehdi', 'anas',
  'zineb', 'walid', 'manal', 'soufiane', 'rim', 'driss', 'khadija',
  'tariq', 'ayoub', 'sara', 'adam', 'nour', 'maryam', 'yassine',
];

const topics = [
  { tag: 'football', text: 'Anyone up for football this weekend?' },
  { tag: 'coffee', text: 'Best coffee spot in town? Looking for recommendations.' },
  { tag: 'photography', text: 'Golden hour photography walk, bring your camera.' },
  { tag: 'hiking', text: 'Planning a hiking trip to the Atlas mountains.' },
  { tag: 'coding', text: 'Just shipped a new TypeScript side project.' },
  { tag: 'music', text: 'Live music night, who is coming?' },
  { tag: 'travel', text: 'Weekend trip ideas around Morocco, share yours.' },
  { tag: 'cooking', text: 'Trying a new tagine recipe tonight.' },
];

const commentTexts = [
  'Nice one!', 'Count me in', 'Great idea', 'Love this',
  'Where exactly?', 'See you there',
];

async function main() {
  if (process.argv.includes('--clean')) {
    const res = await prisma.user.deleteMany({
      where: { email: { endsWith: DOMAIN } },
    });
    console.log('Removed ' + res.count + ' seed users (and their posts).');
    return;
  }

  const existing = await prisma.user.count({
    where: { email: { endsWith: DOMAIN } },
  });
  if (existing > 0) {
    console.log('Already seeded (' + existing + ' users). Run with --clean first.');
    return;
  }

  const password = await bcrypt.hash('password123', 10);

  for (const name of pool) {
    await prisma.interest.upsert({ where: { name }, update: {}, create: { name } });
  }

  // main account + 30 users sharing interests + 1 no-match + 1 other country
  const defs: {
    username: string;
    bio: string;
    city: { name: string; lat: number; lng: number };
    interests: string[];
  }[] = [
    {
      username: 'search_main',
      bio: 'Main account used to test search, filters and pagination.',
      city: cities[0],
      interests: ['Programming', 'Photography', 'Coffee', 'Sports', 'Music'],
    },
  ];

  names.forEach((name, i) => {
    const interests = [
      pool[i % 10],
      pool[(i + 3) % 10],
      pool[(i + 6) % 10],
    ];
    const city = cities[i % cities.length];
    defs.push({
      username: name + '_seed',
      bio: 'Loves ' + interests.join(', ') + ' in ' + city.name.split(',')[0] + '.',
      city,
      interests,
    });
  });

  defs.push({
    username: 'casa_nomatch_seed',
    bio: 'Same city as the main account but no shared interests.',
    city: cities[0],
    interests: ['Cooking', 'Reading', 'Fitness'],
  });
  defs.push({
    username: 'lucas_madrid_seed',
    bio: 'Other country, must never appear for Moroccan users.',
    city: { name: 'Madrid, Spain', lat: 40.4168, lng: -3.7038 },
    interests: ['Programming', 'Photography', 'Coffee'],
  });

  const users = [];
  for (let i = 0; i < defs.length; i++) {
    const d = defs[i];
    const user = await prisma.user.create({
      data: {
        username: d.username,
        email: d.username + DOMAIN,
        password,
        bio: d.bio,
        avatarUrl: 'https://i.pravatar.cc/150?img=' + ((i % 70) + 1),
        location: d.city.name,
        latitude: d.city.lat,
        longitude: d.city.lng,
        interests: { connect: d.interests.map((n) => ({ name: n })) },
      },
    });
    users.push(user);
  }
  console.log('Created ' + users.length + ' users.');

  let extras = true;
  const now = Date.now();

  for (let k = 0; k < 60; k++) {
    const topic = topics[k % topics.length];
    const author = users[k % users.length];

    const post = await prisma.post.create({
      data: {
        userId: author.id,
        content: topic.text + ' (post ' + (k + 1) + ')',
        caption: k % 5 === 0 ? 'Caption about ' + topic.tag : null,
        createdAt: new Date(now - k * 20 * HOUR),
      },
    });

    if (!extras) continue;

    try {
      const likeCount = (k * 7) % 9;
      const commentCount = (k * 5) % 6;

      for (let j = 0; j < likeCount; j++) {
        await prisma.like.create({
          data: { postId: post.id, userId: users[(k + j + 1) % users.length].id },
        });
      }
      for (let j = 0; j < commentCount; j++) {
        await prisma.comment.create({
          data: {
            postId: post.id,
            userId: users[(k + j + 2) % users.length].id,
            content: commentTexts[(k + j) % commentTexts.length],
          },
        });
      }
    } catch (e) {
      extras = false;
      console.log('Likes/comments skipped: ' + (e as Error).message.slice(0, 300));
    }
  }

  console.log('Created 60 posts' + (extras ? ' with likes and comments.' : ' (without likes/comments).'));
  console.log('Login email:    search_main' + DOMAIN);
  console.log('Login password: password123');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
