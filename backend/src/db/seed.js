const bcrypt = require('bcryptjs');
const { pool, withTransaction } = require('../config/db');

const SEED_USERS = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    first_name: 'Lorenzo',
    middle_name: 'Reyes',
    last_name: 'Bautista',
    email: 'admin@madmaxgym.com',
    password: 'Admin@2026!',
    role_code: 'ADMIN',
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    first_name: 'Marcus',
    middle_name: 'Aurelius',
    last_name: 'Vance',
    email: 'owner@madmaxgym.com',
    password: 'Owner@2026!',
    role_code: 'OWNER',
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    first_name: 'Bianca',
    middle_name: null,
    last_name: 'Navarro',
    email: 'staff@madmaxgym.com',
    password: 'Staff@2026!',
    role_code: 'STAFF',
  },
  {
    id: '10000000-0000-4000-8000-000000000004',
    first_name: 'Rafael',
    middle_name: 'Santos',
    last_name: 'Mendoza',
    email: 'member@madmaxgym.com',
    password: 'Member@2026!',
    role_code: 'MEMBER',
  },
];

async function runSeed() {
  const year = new Date().getFullYear();

  await withTransaction(async (client) => {
    for (const u of SEED_USERS) {
      const passwordHash = await bcrypt.hash(u.password, 10);
      await client.query(
        `INSERT INTO users (id, first_name, middle_name, last_name, email, password_hash, role_code, is_email_verified, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, TRUE)
         ON CONFLICT (email) DO NOTHING`,
        [u.id, u.first_name, u.middle_name, u.last_name, u.email, passwordHash, u.role_code]
      );
    }

    // Ensure seeded demo member profile exists for member@madmaxgym.com
    const memberCode = `MEM-${year}-0001`;
    await client.query(
      `INSERT INTO members (
         id, user_id, member_code, qr_token, first_name, middle_name, last_name,
         email, phone, gender_code, birth_date, is_active
       )
       VALUES (
         '20000000-0000-4000-8000-000000000001',
         '10000000-0000-4000-8000-000000000004',
         $1, $2, 'Rafael', 'Santos', 'Mendoza',
         'member@madmaxgym.com', '09178841209', 'MALE', '1998-05-14', TRUE
       )
       ON CONFLICT (phone) DO NOTHING`,
      [memberCode, `MMG-QR-${memberCode}`]
    );

    // Sync member_code_seq past existing seeded rows
    await client.query(
      `SELECT setval(
         'member_code_seq',
         GREATEST((SELECT COUNT(*)::bigint FROM members), 1),
         TRUE
       )`
    );
  });

  console.log('[seed] Sprint 1 demo accounts seeded successfully:');
  console.log('       Administrator : admin@madmaxgym.com  / Admin@2026!');
  console.log('       Gym Owner     : owner@madmaxgym.com  / Owner@2026!');
  console.log('       Front Desk    : staff@madmaxgym.com  / Staff@2026!');
  console.log('       Gym Member    : member@madmaxgym.com / Member@2026!');
}

if (require.main === module) {
  runSeed()
    .then(async () => {
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[seed] Seeding failed:', err);
      await pool.end();
      process.exit(1);
    });
}

module.exports = { runSeed };
