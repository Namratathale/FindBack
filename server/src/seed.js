import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { Item } from './models/Item.js';
import { Claim } from './models/Claim.js';

function hoursAgo(hours) {
  return new Date(Date.now() - hours * 3_600_000);
}

async function seed() {
  if (env.nodeEnv === 'production' && !process.argv.includes('--force')) {
    throw new Error('Refusing to seed in production without --force.');
  }

  await connectDB(env.mongoUri);

  try {
    await Claim.deleteMany({});
    await Item.deleteMany({});
    await Promise.all([Item.syncIndexes(), Claim.syncIndexes()]);


    const items = await Item.insertMany([
      // Strong match pair 1: wallet (color family + 1 BFS hop)
      {
        type: 'lost',
        title: 'Black leather bifold wallet',
        description: 'Has a small brass zipper coin pouch inside and college transit pass.',
        category: 'wallet',
        color: 'black',
        zone: 'library',
        locationDetail: 'Second floor quiet study desks',
        occurredAt: hoursAgo(6),
        status: 'OPEN',
        reporterName: 'Riya Deshmukh',
        reporterContact: 'riya.d@example.edu',
      },
      {
        type: 'found',
        title: 'Black leather wallet with ID slot',
        description: 'Found beside the wooden study table near the charging sockets.',
        category: 'wallet',
        color: 'charcoal',
        zone: 'lobby',
        locationDetail: 'Handed to front desk tray',
        occurredAt: hoursAgo(4),
        status: 'OPEN',
        reporterName: 'Karan Mehta',
        reporterContact: 'karan.m@example.edu',
      },
      // Strong match pair 2: water bottle (navy/blue family + 1 hop)
      {
        type: 'lost',
        title: 'Navy steel water bottle',
        description: '750ml matte insulated flask with a tiny scratch on the lid.',
        category: 'bottle',
        color: 'navy',
        zone: 'cafeteria',
        locationDetail: 'Near juice counter seating',
        occurredAt: hoursAgo(14),
        status: 'OPEN',
        reporterName: 'Sneha Kulkarni',
        reporterContact: 'sneha.k@example.edu',
      },
      {
        type: 'found',
        title: 'Blue insulated steel bottle',
        description: 'Matte metal flask left on row C after the morning seminar.',
        category: 'bottle',
        color: 'blue',
        zone: 'auditorium',
        locationDetail: 'Backstage lost box',
        occurredAt: hoursAgo(12),
        status: 'OPEN',
        reporterName: 'Arjun Pawar',
        reporterContact: 'arjun.p@example.edu',
      },
      // Strong match pair 3: earbuds (exact color + same zone)
      {
        type: 'lost',
        title: 'Silver wireless earbuds case',
        description: 'Compact charging case with a faint monogram sticker on the back.',
        category: 'electronics',
        color: 'silver',
        zone: 'lab-block',
        locationDetail: 'Computer Lab 3, bench 12',
        occurredAt: hoursAgo(3),
        status: 'OPEN',
        reporterName: 'Vikram Joshi',
        reporterContact: 'vikram.j@example.edu',
      },
      {
        type: 'found',
        title: 'Silver earbuds charging case',
        description: 'Found plugged in near the back row power strip.',
        category: 'electronics',
        color: 'silver',
        zone: 'lab-block',
        locationDetail: 'Lab assistant cabinet',
        occurredAt: hoursAgo(2),
        status: 'OPEN',
        reporterName: 'Pooja Nair',
        reporterContact: 'pooja.n@example.edu',
      },
      // Match pair 4: keys (color family + 2 hops: parking -> main-gate -> lobby)
      {
        type: 'lost',
        title: 'Honda bike keys with red lanyard',
        description: 'Single ignition key plus small locker padlock key.',
        category: 'keys',
        color: 'red',
        zone: 'parking',
        locationDetail: 'Two-wheeler bay B',
        occurredAt: hoursAgo(28),
        status: 'OPEN',
        reporterName: 'Siddharth Rao',
        reporterContact: 'siddharth.r@example.edu',
      },
      {
        type: 'found',
        title: 'Bike keys on crimson keychain',
        description: 'Picked up near the entry turnstile with two keys attached.',
        category: 'keys',
        color: 'crimson',
        zone: 'lobby',
        locationDetail: 'Security reception',
        occurredAt: hoursAgo(25),
        status: 'OPEN',
        reporterName: 'Neha Verma',
        reporterContact: 'neha.v@example.edu',
      },
      // Match pair 5: backpack (unreachable annex zone test case)
      {
        type: 'lost',
        title: 'Green canvas laptop backpack',
        description: 'Contains spiral notebooks and a steel ruler inside the front zip.',
        category: 'bag',
        color: 'green',
        zone: 'library',
        locationDetail: 'Reading room lockers',
        occurredAt: hoursAgo(48),
        status: 'OPEN',
        reporterName: 'Tanvi Patil',
        reporterContact: 'tanvi.p@example.edu',
      },
      {
        type: 'found',
        title: 'Olive canvas backpack',
        description: 'Medium rucksack left outside the annex waiting bench.',
        category: 'bag',
        color: 'olive',
        zone: 'annex-office',
        locationDetail: 'Annex front counter',
        occurredAt: hoursAgo(44),
        status: 'OPEN',
        reporterName: 'Devika Iyer',
        reporterContact: 'devika.i@example.edu',
      },
      // Standalone open items
      {
        type: 'found',
        title: 'Student ID card - Computer Engg',
        description: 'Laminated blue lanyard badge found near the bus drop-off.',
        category: 'id-card',
        color: 'white',
        zone: 'main-gate',
        locationDetail: 'Guard cabin desk',
        occurredAt: hoursAgo(10),
        status: 'OPEN',
        reporterName: 'Manish Gupta',
        reporterContact: 'manish.g@example.edu',
      },
      {
        type: 'lost',
        title: 'Denim jacket with metal pins',
        description: 'Medium button-up jacket draped over an aisle seat during fest rehearsal.',
        category: 'clothing',
        color: 'denim',
        zone: 'auditorium',
        locationDetail: 'Balcony row F',
        occurredAt: hoursAgo(72),
        status: 'OPEN',
        reporterName: 'Ananya Sen',
        reporterContact: 'ananya.s@example.edu',
      },
      // Workflow state: CLAIMED
      {
        type: 'found',
        title: 'Graphite Casio scientific calculator',
        description: 'fx-991EX classwiz with initials written on the slide cover.',
        category: 'electronics',
        color: 'graphite',
        zone: 'lab-block',
        locationDetail: 'Exam hall B',
        occurredAt: hoursAgo(96),
        status: 'OPEN',
        reporterName: 'Harsh Malhotra',
        reporterContact: 'harsh.m@example.edu',
      },
      // Workflow state: RETURNED
      {
        type: 'found',
        title: 'Maroon umbrella with wooden handle',
        description: 'Compact folding umbrella kept inside the lobby umbrella stand.',
        category: 'accessories',
        color: 'maroon',
        zone: 'lobby',
        locationDetail: 'East entrance rack',
        occurredAt: hoursAgo(140),
        status: 'OPEN',
        reporterName: 'Nisha Shetty',
        reporterContact: 'nisha.s@example.edu',
      },
    ]);

    const walletFound = items[1];
    const earbudsFound = items[5];
    const calcFound = items[12];
    const umbrellaFound = items[13];

    const [walletClaim, earbudsClaim, calcApprovedClaim, umbrellaApprovedClaim] =
      await Claim.insertMany([
        {
          itemId: walletFound._id,
          claimantName: 'Riya Deshmukh',
          claimantContact: 'riya.d@example.edu',
          proofMessage: 'It has a brass coin zipper inside and a folded monthly transit pass.',
          status: 'PENDING',
        },
        {
          itemId: earbudsFound._id,
          claimantName: 'Vikram Joshi',
          claimantContact: 'vikram.j@example.edu',
          proofMessage: 'The back hinge has a faint VJ monogram sticker and one scratch.',
          status: 'PENDING',
        },
        {
          itemId: calcFound._id,
          claimantName: 'Meera Joshi',
          claimantContact: 'meera.j@example.edu',
          proofMessage: 'The inside of the slide cover has MJ written with silver marker.',
          status: 'APPROVED',
          resolutionNote: 'Initials verified in person at lab desk.',
          resolvedAt: hoursAgo(60),
        },
        {
          itemId: umbrellaFound._id,
          claimantName: 'Rohan Nair',
          claimantContact: 'rohan.n@example.edu',
          proofMessage: 'One tip cap is missing and there is a small knot on the wrist strap.',
          status: 'APPROVED',
          resolutionNote: 'Verified and picked up from lobby reception.',
          resolvedAt: hoursAgo(105),
        },
      ]);

    await Item.findByIdAndUpdate(calcFound._id, {
      $set: { status: 'CLAIMED', claimedBy: calcApprovedClaim._id },
    });
    await Item.findByIdAndUpdate(umbrellaFound._id, {
      $set: {
        status: 'RETURNED',
        claimedBy: umbrellaApprovedClaim._id,
        returnedAt: hoursAgo(100),
      },
    });

    console.log(
      `Seeded ${items.length} items and 4 claims (2 PENDING, 1 CLAIMED, 1 RETURNED).`
    );
  } finally {
    await disconnectDB();
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
