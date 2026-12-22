// Demo data for the defense. Safe to run again: it removes and recreates ONLY the
// accounts listed below (and what belongs to them), never any other user.
// Run it with: backend/prisma/demo-seed/run.sh
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcrypt';
import { copyFile, mkdir, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const uploads = join(process.cwd(), 'uploads');
const PASSWORD = 'Demo1234!';
const HOUR = 3600_000;
const now = Date.now();
const ago = (hours) => new Date(now - hours * HOUR);

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const users = [
  ['yasmine', 'Yasmine', 'Alaoui', 'Casablanca, Morocco', 33.5731, -7.5898, 'Photographer. Always chasing good light and good coffee.', ['Photography', 'Coffee & Food', 'Hiking', 'Art & Design']],
  ['omar', 'Omar', 'Benali', 'Khouribga, Morocco', 32.8811, -6.9063, 'Developer by day, board game host by night.', ['Board Games', 'Coffee & Food', 'Hiking', 'Film']],
  ['lina', 'Lina', 'Tazi', 'Rabat, Morocco', 34.0209, -6.8416, 'Book club regular. I write short things about long walks.', ['Book Club', 'Writing', 'Hiking', 'Photography']],
  ['karim', 'Karim', 'Idrissi', 'Marrakech, Morocco', 31.6295, -7.9811, 'Mountains on weekends. Ask me about trail routes.', ['Hiking', 'Climbing', 'Camping', 'Photography']],
  ['sara', 'Sara', 'Mansouri', 'Agadir, Morocco', 30.4278, -9.5981, 'Surf, sun and early mornings.', ['Surfing', 'Beach', 'Sports', 'Coffee & Food']],
  ['hamza', 'Hamza', 'Chraibi', 'Casablanca, Morocco', 33.5899, -7.6039, 'Skateboards, architecture and loud music.', ['Music', 'Art & Design', 'Sports', 'Photography']],
  ['nadia', 'Nadia', 'Fassi', 'Fes, Morocco', 34.0331, -5.0003, 'Home cook and volunteer. My profile is for friends only.', ['Cooking', 'Volunteering', 'Book Club', 'Coffee & Food']],
  ['adil', 'Adil', 'Rami', 'Tangier, Morocco', 35.7595, -5.834, 'New here! Looking for people to cycle and travel with.', ['Cycling', 'Camping', 'Photography', 'Hiking']],
].map(([key, firstname, lastname, location, latitude, longitude, bio, interests]) => ({
  key, firstname, lastname, location, latitude, longitude, bio, interests,
  username: `${key}_demo`,
  email: `${key}@wemeet.test`,
}));

// adil has no friends yet: use that account to show friend requests.
const friendships = [
  ['yasmine', 'omar'], ['yasmine', 'lina'], ['yasmine', 'karim'], ['yasmine', 'sara'],
  ['omar', 'lina'], ['omar', 'hamza'], ['omar', 'nadia'], ['karim', 'sara'],
  ['lina', 'nadia'], ['hamza', 'sara'], ['karim', 'omar'],
];
const pendingRequests = [['hamza', 'yasmine'], ['adil', 'yasmine'], ['adil', 'omar']];

// [author, image, caption, tags], newest first
const posts = [
  ['yasmine', 30, 'Found these two on a shelf today. Film cameras still feel like magic.', ['camera', 'vintage', 'photography']],
  ['karim', 36, 'Clouds rolling over the ridge. Worth every step of the climb.', ['mountain', 'hiking', 'nature']],
  ['sara', 31, 'The water was this blue, no filter needed.', ['sea', 'coast', 'nature']],
  ['hamza', 20, 'Architecture that looks like it is moving.', ['architecture', 'abstract', 'design']],
  ['lina', 2, 'A tunnel made of trees. I stayed here for an hour with a book.', ['forest', 'path', 'nature']],
  ['omar', 26, 'Two tracks, one direction. Good metaphor for a team project.', ['railway', 'travel', 'forest']],
  ['yasmine', 3, 'Waited until the stars came out for this one.', ['lighthouse', 'night', 'stars']],
  ['karim', 34, 'Slept at minus ten. Would do it again.', ['camping', 'snow', 'mountain']],
  ['nadia', 5, 'Quiet morning before a long day of volunteering.', ['lake', 'sunrise', 'nature']],
  ['sara', 7, 'My favourite way to end a week.', ['beach', 'pier', 'sea']],
  ['hamza', 27, 'New board, same old jacket.', ['skateboard', 'interior', 'lifestyle']],
  ['adil', 1, 'Hello WeMeet! First post, first canyon.', ['canyon', 'desert', 'travel']],
  ['lina', 23, 'Some places look exactly like the book described them.', ['castle', 'forest', 'travel']],
  ['yasmine', 22, 'Behind the camera is where I am happiest.', ['camera', 'portrait', 'photography']],
  ['omar', 11, 'City lights in black and white.', ['bridge', 'city', 'night']],
  ['karim', 8, 'Can you spot the hiker? Scale is everything.', ['mountain', 'hiking', 'landscape']],
  ['adil', 12, 'Strangest thing I have ever walked up to.', ['plane', 'travel', 'landscape']],
  ['hamza', 24, 'Station geometry.', ['railway', 'city', 'lines']],
  ['nadia', 15, 'Summer in one picture.', ['grass', 'summer', 'nature']],
  ['sara', 13, 'Looking for the next wave.', ['sea', 'view', 'travel']],
  ['lina', 21, 'Best reading bench so far. Mist included.', ['fog', 'forest', 'bench']],
  ['yasmine', 33, 'Forty minutes of exposure and one very cold photographer.', ['stars', 'night', 'desert']],
  ['karim', 10, 'Reward at the end of the trail.', ['waterfall', 'forest', 'nature']],
  ['omar', 9, 'We looked at each other for a while. Then it won.', ['animal', 'wildlife', 'snow']],
];

const blogs = [
  ['yasmine', 'Photography', 'Three habits that improved my photos', 'I used to think I needed a better camera. What I needed was better habits.\n\nFirst, I arrive early. The light one hour before sunset does most of the work for me.\n\nSecond, I take the photo, then move two steps and take it again. The second one is usually better.\n\nThird, I delete a lot. Showing five strong pictures says more than showing fifty average ones.\n\nIf you want to practise together, join one of my photo walks on WeMeet.'],
  ['omar', 'Social', 'How to host a board game night', 'Hosting is easier than people think. Here is what works for me.\n\nInvite five or six people, not twelve. Everyone should get to play.\n\nStart with a game that takes ten minutes to explain. Save the big strategy box for later.\n\nPut the snacks away from the board. I learned this the hard way.\n\nMost important: welcome the person who came alone. That is usually the one who comes back every week.'],
  ['karim', 'Outdoors', 'Your first mountain hike: a short checklist', 'Before your first real hike, check these things.\n\nWater: more than you think you need.\nShoes: already broken in, never brand new.\nLayers: it gets cold quickly once you stop walking.\nTime: decide on a turn-back hour and respect it.\nPeople: tell someone where you are going.\n\nThe summit is optional. Coming back is not. Start with a short trail, go with a group, and enjoy the way up.'],
  ['lina', 'Books', 'Why I joined a book club', 'I read alone for years and forgot most of what I read.\n\nThen a friend invited me to a book club. Suddenly I had to explain why I liked a character, or defend an ending everyone else hated.\n\nI now read more slowly and remember more. I have also finished books I would never have picked myself.\n\nYou do not need to be an expert to join one. You only need to have an opinion and be ready to change it.'],
  ['sara', 'Sports', 'Learning to surf as an adult', 'I stood on a board for the first time at twenty-four, and I fell for two full weeks.\n\nWhat helped: taking lessons in small waves, practising the pop-up at home on a carpet, and going with friends who laughed with me and not at me.\n\nThe sea does not care how old you are. Go early, stay close to the shore, and stop when you are tired.'],
  ['hamza', 'Design', 'Look up: the city is a free museum', 'We walk through our cities looking at our phones. Try one street with your head up.\n\nYou will notice balconies, old signs, strange windows and patterns that nobody planned.\n\nI started taking one photo of a building every day. After a month I knew my own neighbourhood better than in the ten years before.\n\nPick one street this week and tell me what you find.'],
  ['nadia', 'Volunteering', 'Small help is still help', 'People often tell me they have no time to volunteer. Two hours a month is enough to start.\n\nSort books, serve a meal, help one student with homework. It looks small, but it is not small for the person in front of you.\n\nBring a friend for the first time. It is easier to walk through the door together.'],
  ['adil', 'Travel', 'Travelling with one backpack', 'My rule is simple: if I cannot carry it up the stairs, it stays at home.\n\nThree shirts, one warm layer, one pair of good shoes, a charger and a notebook.\n\nA light bag means I can change plans, walk instead of taking a taxi, and say yes when someone offers to show me around. The best parts of my trips were never in the bag.'],
];

const comments = [
  'This is beautiful!', 'I need to go there.', 'Great shot, the light is perfect.', 'Take me with you next time!',
  'Love this one.', 'How long did it take you?', 'Adding this to my list.', 'The colours are amazing.',
];
const blogComments = [
  'Really useful, thank you!', 'I had the same experience.', 'Saving this for later.', 'Well written, I agree with every point.',
];

// [host, title, category, place, longitude, latitude, days from today, UTC hour, duration, capacity, guests]
const slots = [
  ['yasmine', 'Sunset photo walk', 'Photography', 'Corniche Ain Diab, Casablanca', -7.6700, 33.5930, 1, 16, 2, 6, ['omar', 'lina']],
  ['omar', 'Board game night', 'Gaming', 'City center, Khouribga', -6.9063, 32.8811, 1, 19, 3, 6, ['yasmine', 'hamza', 'nadia']],
  ['karim', 'Beginner hike', 'Outdoor', 'Imlil, High Atlas', -7.9190, 31.1370, 3, 8, 6, 8, ['yasmine', 'sara']],
  ['lina', 'Book club: short stories', 'Culture', 'Hassan district, Rabat', -6.8230, 34.0240, 2, 17, 2, 2, ['yasmine', 'omar']],
  ['sara', 'Morning surf session', 'Sports', 'Taghazout beach', -9.7110, 30.5450, 4, 9, 2, 5, ['karim']],
  ['hamza', 'Skate and architecture tour', 'Art', 'Mohammed V Square, Casablanca', -7.6190, 33.5900, 5, 14, 2, 6, ['omar']],
  ['yasmine', 'Coffee and portfolio review', 'Food & Drink', 'Maarif, Casablanca', -7.6350, 33.5800, 6, 10, 1, 4, ['karim']],
  ['omar', 'Coding meetup', 'Technology', 'City center, Khouribga', -6.9100, 32.8850, 8, 15, 3, 10, ['karim', 'lina']],
  ['nadia', 'Community cooking day', 'Volunteering', 'Medina, Fes', -4.9780, 34.0640, 9, 11, 3, 8, ['lina']],
];

const directChats = [
  ['yasmine', 'omar', [
    ['omar', 'Hey Yasmine! Are you coming to the game night?'],
    ['yasmine', 'Yes! Should I bring anything?'],
    ['omar', 'Just snacks. And your competitive side.'],
    ['yasmine', 'Deal. Join my photo walk too, there is still room.'],
    ['omar', 'Already joined. See you there!'],
  ]],
  ['yasmine', 'lina', [
    ['yasmine', 'I finished the book. That ending!'],
    ['lina', 'Do not say more, half the club is still on chapter five.'],
  ]],
  ['karim', 'yasmine', [
    ['karim', 'The trail is clear for the weekend. Bring warm layers.'],
    ['yasmine', 'Perfect, camera batteries are charging.'],
  ]],
];

async function install(kind, file) {
  const storageKey = `${kind}/demo-${file}`;
  await mkdir(join(uploads, kind), { recursive: true });
  await copyFile(join(here, kind === 'posts' ? 'images' : 'avatars', file), join(uploads, storageKey));
  return { storageKey, size: (await stat(join(uploads, storageKey))).size };
}

async function main() {
  // Copy the files first, so a missing image stops the script before the database changes.
  const files = {};
  for (const [, image] of posts) files[image] = await install('posts', `${image}.jpg`);
  for (const user of users) files[user.key] = await install('avatars', `${user.key}.png`);
  const password = await bcrypt.hash(PASSWORD, 10);

  await prisma.$transaction(async (db) => {
    const old = await db.user.findMany({
      where: { email: { in: users.map((user) => user.email) } },
      select: { id: true },
    });
    const oldIds = old.map((user) => user.id);
    if (oldIds.length) {
      await db.groupChat.deleteMany({
        where: { directKey: { not: null }, participants: { some: { userId: { in: oldIds } } } },
      });
      await db.user.deleteMany({ where: { id: { in: oldIds } } });
    }

    const id = {};
    const name = {};
    for (const { key, interests, ...data } of users) {
      const avatar = files[key];
      const user = await db.user.create({
        data: {
          ...data,
          password,
          avatarUrl: `/uploads/${avatar.storageKey}`,
          interests: { connectOrCreate: interests.map((n) => ({ where: { name: n }, create: { name: n } })) },
          settings: { create: { profileVisibility: key === 'nadia' ? 'FRIENDS' : 'EVERYONE' } },
          uploadedFiles: {
            create: { originalName: `${key}.png`, storageKey: avatar.storageKey, mimeType: 'image/png', size: avatar.size, purpose: 'AVATAR' },
          },
        },
      });
      id[key] = user.id;
      name[key] = user.username;
    }

    const notify = (to, from, type, title, message, data, hours) =>
      db.notification.create({
        data: { userId: id[to], actorId: id[from], type, action: 'CREATED', title, message, data, createdAt: ago(hours) },
      });

    for (const [a, b] of friendships) {
      await db.friend.create({ data: { userId: id[a], friendId: id[b], status: 'ACCEPTED' } });
    }
    for (const [from, to] of pendingRequests) {
      const request = await db.friend.create({ data: { userId: id[from], friendId: id[to], status: 'PENDING' } });
      await notify(to, from, 'FRIEND', 'New friend request', `${name[from]} sent you a friend request.`,
        { friendRequestId: request.id, senderId: id[from] }, 2);
    }

    // Nadia's content is for friends only, so only her friends interact with it.
    const friendsOf = (key) => friendships.filter((f) => f.includes(key)).map((f) => (f[0] === key ? f[1] : f[0]));
    const audience = (author) =>
      author === 'nadia' ? friendsOf('nadia') : users.map((u) => u.key).filter((key) => key !== author);

    for (const [i, [author, image, content, tags]] of posts.entries()) {
      const hours = 1 + i * 3;
      const file = files[image];
      const post = await db.post.create({
        data: {
          userId: id[author], content, tags, createdAt: ago(hours),
          images: { create: { ownerId: id[author], originalName: `${image}.jpg`, storageKey: file.storageKey, mimeType: 'image/jpeg', size: file.size, purpose: 'POST' } },
        },
      });
      const others = audience(author);
      const likers = others.filter((_, n) => (n * 3 + i) % 5 < 3);
      await db.like.createMany({ data: likers.map((key) => ({ postId: post.id, userId: id[key], createdAt: ago(hours - 0.4) })) });
      for (let c = 0; c < (i % 3) + 1; c++) {
        const by = others[(i + c * 2) % others.length];
        await db.comment.create({
          data: { postId: post.id, userId: id[by], content: comments[(i + c * 3) % comments.length], createdAt: ago(hours - 0.5 - c * 0.1) },
        });
      }
    }

    for (const [i, [author, category, title, body]] of blogs.entries()) {
      const hours = 2 + i * 7;
      const blog = await db.blogPost.create({
        data: { userId: id[author], category, title, body, createdAt: ago(hours) },
      });
      const others = audience(author);
      await db.like.createMany({
        data: others.filter((_, n) => (n + i) % 3 !== 0).map((key) => ({ blogId: blog.id, userId: id[key] })),
      });
      for (let c = 0; c < 2; c++) {
        await db.comment.create({
          data: { blogId: blog.id, userId: id[others[(i + c) % others.length]], content: blogComments[(i + c) % 4], createdAt: ago(hours - 1 - c * 0.2) },
        });
      }
    }

    for (const [host, title, category, place, x, y, days, hour, duration, capacity, guests] of slots) {
      const startAt = new Date(now);
      startAt.setUTCDate(startAt.getUTCDate() + days);
      startAt.setUTCHours(hour, 0, 0, 0);
      const endAt = new Date(startAt.getTime() + duration * HOUR);
      const people = [host, ...guests].map((key) => ({ userId: id[key] }));
      const slot = await db.slot.create({
        data: {
          hostId: id[host], title, category, locationName: place, locationX: x, locationY: y,
          startAt, endAt, expiresAt: endAt, capacityTarget: capacity,
          status: guests.length >= capacity ? 'FULL' : 'OPEN',
          participants: { create: people },
        },
      });
      await db.groupChat.create({
        data: {
          slotId: slot.id,
          participants: { create: people },
          messages: {
            create: [
              { senderId: id[host], content: `Welcome to "${title}"! Ask me anything here.`, createdAt: ago(5) },
              { senderId: id[guests[0]], content: 'Cannot wait, see you there!', createdAt: ago(4) },
            ],
          },
        },
      });
    }

    for (const [a, b, messages] of directChats) {
      await db.groupChat.create({
        data: {
          directKey: [id[a], id[b]].sort().join(':'),
          participants: { create: [{ userId: id[a] }, { userId: id[b] }] },
          messages: {
            create: messages.map(([from, content], n) => ({
              senderId: id[from], content, createdAt: ago(3 - n * 0.1),
            })),
          },
        },
      });
    }
  }, { timeout: 60_000 });

  console.log(`Done: ${users.length} users, ${posts.length} posts, ${blogs.length} blogs, ${slots.length} slots.`);
  console.table(users.map(({ username, email }) => ({ username, email, password: PASSWORD })));
}

main()
  .catch((error) => { console.error('Demo seed failed:', error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
