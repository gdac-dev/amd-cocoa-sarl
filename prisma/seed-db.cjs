const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const dbPath = path.join(__dirname, 'dev.db');
const buffer = fs.readFileSync(dbPath);

function cuid() {
  return 'c' + crypto.randomBytes(12).toString('hex').slice(0, 24);
}

async function main() {
  // Hash the admin password using the same bcrypt approach
  // Since bcryptjs might not be CJS-friendly, we'll compute it inline
  let bcrypt;
  try {
    bcrypt = require('bcryptjs');
  } catch {
    console.log('Installing bcryptjs...');
    require('child_process').execSync('npm install bcryptjs --no-save', { stdio: 'inherit' });
    bcrypt = require('bcryptjs');
  }

  const SQL = await initSqlJs();
  const db = new SQL.Database(buffer);

  // Clear existing data
  db.run("DELETE FROM OrderItem");
  db.run("DELETE FROM \"Order\"");
  db.run("DELETE FROM Product");
  db.run("DELETE FROM Category");
  db.run("DELETE FROM User");

  // Create Admin
  const adminHash = bcrypt.hashSync("admin123", 10);
  const adminId = cuid();
  db.run(
    `INSERT INTO User (id, name, email, passwordHash, role, isActive, isSeller, isApproved, isEmailVerified, twoFactorEnabled) 
     VALUES (?, ?, ?, ?, ?, 1, 0, 0, 1, 0)`,
    [adminId, "AMD Admin", "admin@amdcocoa.com", adminHash, "ADMIN"]
  );
  console.log('✅ Admin created: admin@amdcocoa.com / admin123');

  // Create Categories
  const categories = [
    { name: "Cacao Powder", slug: "cacao-powder", desc: "Rich, premium cacao powder for baking and beverages." },
    { name: "Cacao Butter", slug: "cacao-butter", desc: "Pure, natural cacao butter for culinary and cosmetic use." },
    { name: "Cacao Nibs", slug: "cacao-nibs", desc: "Crunchy, raw cacao nibs packed with antioxidants." },
    { name: "Dark Chocolate", slug: "dark-chocolate", desc: "Artisanal dark chocolate bars crafted for true connoisseurs." },
    { name: "Cacao Paste", slug: "cacao-paste", desc: "100% pure unsweetened cacao paste." },
    { name: "Gift Sets", slug: "gift-sets", desc: "Curated selections of our finest products." },
  ];

  const catIds = {};
  for (const c of categories) {
    const id = cuid();
    catIds[c.slug] = id;
    db.run(
      `INSERT INTO Category (id, name, slug, description) VALUES (?, ?, ?, ?)`,
      [id, c.name, c.slug, c.desc]
    );
  }
  console.log('✅ Created', categories.length, 'categories');

  // Create Products
  const products = [
    {
      name: "Premium Roasted Cocoa Beans",
      slug: "premium-roasted-cocoa-beans",
      price: 25, stock: 100,
      shortDesc: "Rich, aromatic roasted cocoa beans perfect for snacking or grinding.",
      desc: "Our Premium Roasted Cocoa Beans are sourced from the finest plantations. They bring a deep, rich flavor that is perfect for culinary uses, artisan chocolate making, or enjoying as a healthy snack.",
      image: "/product_cocoa_beans_1775744210545.png",
      catSlug: "cacao-nibs",
    },
    {
      name: "Artisanal Dark Chocolate Bar",
      slug: "artisanal-dark-chocolate-bar",
      price: 40, stock: 50,
      shortDesc: "70% Single-origin dark chocolate, crafted for true connoisseurs.",
      desc: "Experience the intense, fruit-forward notes of our Artisanal Dark Chocolate Bar. Made with 70% single-origin cocoa, it melts smoothly and delivers a sophisticated taste profile.",
      image: "/product_chocolate_1775744306760.png",
      catSlug: "dark-chocolate",
    },
    {
      name: "Pure Natural Cocoa Butter",
      slug: "pure-natural-cocoa-butter",
      price: 32, stock: 75,
      shortDesc: "Raw, unrefined cocoa butter for culinary and cosmetic use.",
      desc: "Extracted from premium cocoa beans, this pure natural cocoa butter retains a subtle chocolate aroma. It's an essential ingredient for homemade chocolates and deeply moisturizing skincare.",
      image: "/product_butter_1775744347368.png",
      catSlug: "cacao-butter",
    },
    {
      name: "Rich Dark Cocoa Powder",
      slug: "rich-dark-cocoa-powder",
      price: 18, stock: 200,
      shortDesc: "Dutch-processed dark cocoa powder for baking and beverages.",
      desc: "Our Rich Dark Cocoa Powder offers a deep, complex chocolate flavor with a smooth finish. Perfect for decadent brownies, rich hot chocolate, and elegant truffles.",
      image: "/product_powder_1775744360696.png",
      catSlug: "cacao-powder",
    },
  ];

  for (const p of products) {
    const id = cuid();
    db.run(
      `INSERT INTO Product (id, name, slug, description, shortDescription, price, stock, unit, image, categoryId)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Unit(s)', ?, ?)`,
      [id, p.name, p.slug, p.desc, p.shortDesc, p.price, p.stock, p.image, catIds[p.catSlug]]
    );
  }
  console.log('✅ Created', products.length, 'products');

  // Save
  const data = db.export();
  fs.writeFileSync(dbPath, Buffer.from(data));
  console.log('✅ Database seeded and saved!');
  db.close();
}

main().catch(e => { console.error('❌', e); process.exit(1); });
