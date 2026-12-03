require("dotenv/config");

const bcrypt = require("bcryptjs");
const { PrismaPg } = require("@prisma/adapter-pg");
const { PrismaClient } = require("@prisma/client");

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL must be configured.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const projects = [
  { code: "PLTU-MED-050MW", name: "PLTU Medan 50 MW" },
  { code: "PLTU-SRY-UNIT8", name: "PLTU Suralaya Unit 8" },
  { code: "PLTG-RIA-030MW", name: "PLTG Riau 30 MW" },
];

const integrations = [
  { provider: "KANNA", displayName: "KANNA" },
  { provider: "FIELDWIRE", displayName: "Fieldwire" },
  { provider: "MANPRO", displayName: "MANPRO" },
  { provider: "PROCORE", displayName: "Procore" },
];

async function seedProjects() {
  for (const project of projects) {
    await prisma.project.upsert({
      where: { code: project.code },
      update: { name: project.name, status: "ACTIVE" },
      create: project,
    });
  }

  for (const integration of integrations) {
    await prisma.platformIntegration.upsert({
      where: { provider: integration.provider },
      update: { displayName: integration.displayName },
      create: integration,
    });
  }

  const adminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (Boolean(adminEmail) !== Boolean(adminPassword)) {
    throw new Error(
      "Set both BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD to bootstrap an administrator.",
    );
  }
  if (adminEmail && adminPassword) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
      throw new Error("BOOTSTRAP_ADMIN_EMAIL must be a valid email address.");
    }
    if (
      adminPassword.length < 12 ||
      Buffer.byteLength(adminPassword, "utf8") > 72
    ) {
      throw new Error(
        "BOOTSTRAP_ADMIN_PASSWORD must be at least 12 characters and no more than 72 bytes.",
      );
    }
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    await prisma.user.upsert({
      where: { email: adminEmail },
      update: {},
      create: {
        fullName: "System Administrator",
        email: adminEmail,
        passwordHash,
        systemRole: "ADMIN",
      },
    });
  } else if (
    (await prisma.user.count({
      where: { systemRole: "ADMIN", status: "ACTIVE" },
    })) === 0
  ) {
    console.warn(
      "No active administrator exists. Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD in .env, then rerun npm run db:seed.",
    );
  }
}

seedProjects()
  .catch((error) => {
    console.error("Project seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
