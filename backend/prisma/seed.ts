import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcrypt';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

const prisma = new PrismaClient({ adapter });

const users = [
  // New Test Account (login with this one)
  {
    username: 'test_explorer',
    email: 'explorer.test@example.com',
    location: 'Casablanca, Morocco',
    latitude: 33.5731,
    longitude: -7.5898,
    bio: 'Exploring local tech, coffee spots, and photography in Casa.',
    avatarUrl: 'https://i.pravatar.cc/150?img=33',
    interests: ['Programming', 'Photography', 'Coffee'],
  },

  // Same city (Casablanca) - should appear first
  {
    username: 'salma_lens',
    email: 'salma.lens@example.com',
    location: 'Casablanca, Morocco',
    latitude: 33.5731,
    longitude: -7.5898,
    bio: 'Street photographer and weekend espresso hunter.',
    avatarUrl: 'https://i.pravatar.cc/150?img=24',
    interests: ['Photography', 'Coffee', 'Art'],
  },
  {
    username: 'tariq_stack',
    email: 'tariq.stack@example.com',
    location: 'Casablanca, Morocco',
    latitude: 33.5731,
    longitude: -7.5898,
    bio: 'TypeScript & Rust enthusiast building side projects.',
    avatarUrl: 'https://i.pravatar.cc/150?img=52',
    interests: ['Programming', 'Coffee', 'Gaming'],
  },
  {
    username: 'khadija_ui',
    email: 'khadija.ui@example.com',
    location: 'Casablanca, Morocco',
    latitude: 33.5731,
    longitude: -7.5898,
    bio: 'Product designer obsessed with clean interfaces.',
    avatarUrl: 'https://i.pravatar.cc/150?img=26',
    interests: ['Design', 'Photography', 'Reading'],
  },

  // Nearby cities (< 100km from Casablanca: Mohammedia, Rabat, El Jadida)
  {
    username: 'walid_surf',
    email: 'walid.surf@example.com',
    location: 'Mohammedia, Morocco',
    latitude: 33.6861,
    longitude: -7.383,
    bio: 'Morning surfer and frontend developer.',
    avatarUrl: 'https://i.pravatar.cc/150?img=53',
    interests: ['Programming', 'Surfing', 'Travel'],
  },
  {
    username: 'zineb_brew',
    email: 'zineb.brew@example.com',
    location: 'Rabat, Morocco',
    latitude: 34.0209,
    longitude: -6.8416,
    bio: 'Specialty coffee lover and indie film fan.',
    avatarUrl: 'https://i.pravatar.cc/150?img=29',
    interests: ['Coffee', 'Movies', 'Photography'],
  },
  {
    username: 'ayoub_ocean',
    email: 'ayoub.ocean@example.com',
    location: 'El Jadida, Morocco',
    latitude: 33.2316,
    longitude: -8.5007,
    bio: 'Coastal walks, books, and coding.',
    avatarUrl: 'https://i.pravatar.cc/150?img=54',
    interests: ['Programming', 'Reading', 'Surfing'],
  },

  // Further Moroccan cities (> 100km: Tangier, Fes, Marrakech, Agadir)
  {
    username: 'manal_north',
    email: 'manal.north@example.com',
    location: 'Tangier, Morocco',
    latitude: 35.7595,
    longitude: -5.834,
    bio: 'Capturing northern sunsets and architecture.',
    avatarUrl: 'https://i.pravatar.cc/150?img=31',
    interests: ['Photography', 'Travel', 'Art'],
  },
  {
    username: 'soufiane_fes',
    email: 'soufiane.fes@example.com',
    location: 'Fes, Morocco',
    latitude: 34.0181,
    longitude: -5.0078,
    bio: 'Backend engineer and traditional music fan.',
    avatarUrl: 'https://i.pravatar.cc/150?img=55',
    interests: ['Programming', 'Music', 'Coffee'],
  },
  {
    username: 'rim_atlas',
    email: 'rim.atlas@example.com',
    location: 'Marrakech, Morocco',
    latitude: 31.6295,
    longitude: -7.9811,
    bio: 'Hiking the Atlas mountains and shooting film.',
    avatarUrl: 'https://i.pravatar.cc/150?img=32',
    interests: ['Hiking', 'Photography', 'Travel'],
  },
  {
    username: 'driss_waves',
    email: 'driss.waves@example.com',
    location: 'Agadir, Morocco',
    latitude: 30.4278,
    longitude: -9.5981,
    bio: 'Code by day, waves by sunset.',
    avatarUrl: 'https://i.pravatar.cc/150?img=56',
    interests: ['Surfing', 'Programming', 'Gaming'],
  },

  // Same city (Casablanca) but ZERO shared interests (should NOT match interest filter)
  {
    username: 'casa_nomatch',
    email: 'casa.nomatch@example.com',
    location: 'Casablanca, Morocco',
    latitude: 33.5731,
    longitude: -7.5898,
    bio: 'Into cooking and yoga, zero shared interests with test_explorer.',
    avatarUrl: 'https://i.pravatar.cc/150?img=35',
    interests: ['Cooking', 'Yoga', 'Hiking'],
  },

  // Different country (should NEVER appear for Moroccan users)
  {
    username: 'lucas_madrid',
    email: 'lucas.madrid@example.com',
    location: 'Madrid, Spain',
    latitude: 40.4168,
    longitude: -3.7038,
    bio: 'Developer based in Spain.',
    avatarUrl: 'https://i.pravatar.cc/150?img=57',
    interests: ['Programming', 'Photography', 'Coffee'],
  },
];

async function main() {
  const hashedPassword = await bcrypt.hash('password123', 10);

  const allInterestNames = [
    ...new Set(users.flatMap((user) => user.interests)),
  ];

  for (const name of allInterestNames) {
    await prisma.interest.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  for (const user of users) {
    const interestConnections = user.interests.map((name) => ({
      name,
    }));

    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        username: user.username,
        bio: user.bio,
        avatarUrl: user.avatarUrl,
        location: user.location,
        latitude: user.latitude,
        longitude: user.longitude,
        interests: {
          set: interestConnections,
        },
      },
      create: {
        username: user.username,
        email: user.email,
        password: hashedPassword,
        bio: user.bio,
        avatarUrl: user.avatarUrl,
        location: user.location,
        latitude: user.latitude,
        longitude: user.longitude,
        interests: {
          connect: interestConnections,
        },
      },
    });
  }

  console.log(`Seed completed: ${users.length} new test users ready.`);
  console.log('Login username: test_explorer');
  console.log('Login email:    explorer.test@example.com');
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
// import 'dotenv/config';
// import { PrismaClient } from '@prisma/client';
// import { PrismaPg } from '@prisma/adapter-pg';
// import bcrypt from 'bcrypt';

// const adapter = new PrismaPg({
//   connectionString: process.env.DATABASE_URL!,
// });

// const prisma = new PrismaClient({ adapter });

// const users = [
//   // Test account: the current user for Discover People
//   {
//     username: 'discover_test',
//     email: 'discover.test@example.com',
//     location: 'Khouribga, Morocco',
//     latitude: 32.8811,
//     longitude: -6.9063,
//     bio: 'Test account for Discover People.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=50',
//     interests: ['Programming', 'Gaming', 'Photography'],
//   },

//   // Same city: should appear first
//   {
//     username: 'sara_dev',
//     email: 'sara.dev@example.com',
//     location: 'Khouribga, Morocco',
//     latitude: 32.8811,
//     longitude: -6.9063,
//     bio: 'Software developer who loves learning new technologies.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=1',
//     interests: ['Programming', 'Technology', 'Reading'],
//   },
//   {
//     username: 'adam_gamer',
//     email: 'adam.gamer@example.com',
//     location: 'Khouribga, Morocco',
//     latitude: 32.8811,
//     longitude: -6.9063,
//     bio: 'Gamer who enjoys meeting people with similar interests.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=4',
//     interests: ['Gaming', 'Technology', 'Movies'],
//   },
//   {
//     username: 'nour_photo',
//     email: 'nour.photo@example.com',
//     location: 'Khouribga, Morocco',
//     latitude: 32.8811,
//     longitude: -6.9063,
//     bio: 'Capturing small moments through my camera.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=7',
//     interests: ['Photography', 'Art', 'Travel'],
//   },

//   // Nearby cities
//   {
//     username: 'youssef_music',
//     email: 'youssef.music@example.com',
//     location: 'Oued Zem, Morocco',
//     latitude: 32.8627,
//     longitude: -6.5736,
//     bio: 'Music lover and amateur photographer.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=2',
//     interests: ['Music', 'Photography', 'Travel'],
//   },
//   {
//     username: 'maryam_reads',
//     email: 'maryam.reads@example.com',
//     location: 'Beni Mellal, Morocco',
//     latitude: 32.3373,
//     longitude: -6.3498,
//     bio: 'Books, coffee and meaningful conversations.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=5',
//     interests: ['Reading', 'Travel', 'Cooking'],
//   },
//   {
//     username: 'nada_design',
//     email: 'nada.design@example.com',
//     location: 'Oued Zem, Morocco',
//     latitude: 32.8627,
//     longitude: -6.5736,
//     bio: 'Creative soul interested in art and design.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=19',
//     interests: ['Art', 'Technology', 'Photography'],
//   },

//   // Other Moroccan cities
//   {
//     username: 'lina_art',
//     email: 'lina.art@example.com',
//     location: 'Rabat, Morocco',
//     latitude: 34.0209,
//     longitude: -6.8416,
//     bio: 'I enjoy drawing, painting and visiting art exhibitions.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=3',
//     interests: ['Art', 'Photography', 'Movies'],
//   },
//   {
//     username: 'hamza_fit',
//     email: 'hamza.fit@example.com',
//     location: 'Marrakech, Morocco',
//     latitude: 31.6295,
//     longitude: -7.9811,
//     bio: 'Fitness enthusiast. Always ready for a new challenge.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=6',
//     interests: ['Fitness', 'Sports', 'Travel'],
//   },
//   {
//     username: 'omar_code',
//     email: 'omar.code@example.com',
//     location: 'Casablanca, Morocco',
//     latitude: 33.5731,
//     longitude: -7.5898,
//     bio: 'Full-stack developer interested in open source.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=8',
//     interests: ['Programming', 'Technology', 'Gaming'],
//   },
//   {
//     username: 'salma_cook',
//     email: 'salma.cook@example.com',
//     location: 'Rabat, Morocco',
//     latitude: 34.0209,
//     longitude: -6.8416,
//     bio: 'I love cooking and discovering new recipes.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=9',
//     interests: ['Cooking', 'Travel', 'Reading'],
//   },
//   {
//     username: 'amine_sport',
//     email: 'amine.sport@example.com',
//     location: 'Casablanca, Morocco',
//     latitude: 33.5731,
//     longitude: -7.5898,
//     bio: 'Football and outdoor activities are my thing.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=10',
//     interests: ['Sports', 'Fitness', 'Gaming'],
//   },
//   {
//     username: 'hiba_movies',
//     email: 'hiba.movies@example.com',
//     location: 'Beni Mellal, Morocco',
//     latitude: 32.3373,
//     longitude: -6.3498,
//     bio: 'Movie nights and good conversations.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=11',
//     interests: ['Movies', 'Music', 'Art'],
//   },
//   {
//     username: 'karim_travel',
//     email: 'karim.travel@example.com',
//     location: 'Marrakech, Morocco',
//     latitude: 31.6295,
//     longitude: -7.9811,
//     bio: 'Exploring Morocco one city at a time.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=12',
//     interests: ['Travel', 'Photography', 'Sports'],
//   },
//   {
//     username: 'imane_tech',
//     email: 'imane.tech@example.com',
//     location: 'Casablanca, Morocco',
//     latitude: 33.5731,
//     longitude: -7.5898,
//     bio: 'Curious about technology and digital creativity.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=13',
//     interests: ['Technology', 'Programming', 'Art'],
//   },
//   {
//     username: 'reda_guitar',
//     email: 'reda.guitar@example.com',
//     location: 'Rabat, Morocco',
//     latitude: 34.0209,
//     longitude: -6.8416,
//     bio: 'Learning guitar and discovering new music.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=14',
//     interests: ['Music', 'Movies', 'Reading'],
//   },
//   {
//     username: 'aya_fitness',
//     email: 'aya.fitness@example.com',
//     location: 'Casablanca, Morocco',
//     latitude: 33.5731,
//     longitude: -7.5898,
//     bio: 'Healthy lifestyle, fitness and positive energy.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=15',
//     interests: ['Fitness', 'Cooking', 'Sports'],
//   },
//   {
//     username: 'bilal_gamer',
//     email: 'bilal.gamer@example.com',
//     location: 'Marrakech, Morocco',
//     latitude: 31.6295,
//     longitude: -7.9811,
//     bio: 'Video games, technology and making friends.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=16',
//     interests: ['Gaming', 'Technology', 'Movies'],
//   },
//   {
//     username: 'siham_books',
//     email: 'siham.books@example.com',
//     location: 'Khouribga, Morocco',
//     latitude: 32.8811,
//     longitude: -6.9063,
//     bio: 'A book lover who enjoys quiet places.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=17',
//     interests: ['Cooking', 'Reading', 'Music'],
//   },
//   {
//     username: 'mehdi_explore',
//     email: 'mehdi.explore@example.com',
//     location: 'Beni Mellal, Morocco',
//     latitude: 32.3373,
//     longitude: -6.3498,
//     bio: 'Always looking for new places to explore.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=18',
//     interests: ['Travel', 'Sports', 'Photography'],
//   },
//   {
//     username: 'anas_food',
//     email: 'anas.food@example.com',
//     location: 'Marrakech, Morocco',
//     latitude: 31.6295,
//     longitude: -7.9811,
//     bio: 'Food lover who enjoys trying different cuisines.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=20',
//     interests: ['Cooking', 'Travel', 'Fitness'],
//   },

//   // Same city, but no shared interests with discover_test
//   {
//     username: 'test_no_match',
//     email: 'no.match@example.com',
//     location: 'Khouribga, Morocco',
//     latitude: 32.8811,
//     longitude: -6.9063,
//     bio: 'This user has no shared interests with the test account.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=21',
//     interests: ['Cooking', 'Travel', 'Reading'],
//   },

//   // Different country: must never appear for a Moroccan user
//   {
//     username: 'yuki_gamer',
//     email: 'yuki.gamer@example.com',
//     location: 'Tokyo, Japan',
//     latitude: 35.6762,
//     longitude: 139.6503,
//     bio: 'Gamer and technology enthusiast.',
//     avatarUrl: 'https://i.pravatar.cc/150?img=22',
//     interests: ['Gaming', 'Technology', 'Programming'],
//   },
// ];

// async function main() {
//   const hashedPassword = await bcrypt.hash('password123', 10);

//   // Create all interests before connecting them to users.
//   const allInterestNames = [
//     ...new Set(users.flatMap((user) => user.interests)),
//   ];

//   for (const name of allInterestNames) {
//     await prisma.interest.upsert({
//       where: { name },
//       update: {},
//       create: { name },
//     });
//   }

//   // Create or update demo users.
//   for (const user of users) {
//     const interestConnections = user.interests.map((name) => ({
//       name,
//     }));

//     await prisma.user.upsert({
//       where: { email: user.email },

//       update: {
//         username: user.username,
//         bio: user.bio,
//         avatarUrl: user.avatarUrl,
//         location: user.location,
//         latitude: user.latitude,
//         longitude: user.longitude,
//         interests: {
//           set: interestConnections,
//         },
//       },

//       create: {
//         username: user.username,
//         email: user.email,
//         password: hashedPassword,
//         bio: user.bio,
//         avatarUrl: user.avatarUrl,
//         location: user.location,
//         latitude: user.latitude,
//         longitude: user.longitude,
//         interests: {
//           connect: interestConnections,
//         },
//       },
//     });
//   }

//   console.log(
//     `Seed completed: ${users.length} demo users created or updated.`,
//   );

//   console.log('Test account: discover_test');
//   console.log('Test email: discover.test@example.com');
//   console.log('Test password: password123');
// }

// main()
//   .catch((error) => {
//     console.error('Seed failed:', error);
//     process.exit(1);
//   })
//   .finally(async () => {
//     await prisma.$disconnect();
//   });
