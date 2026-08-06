const bcrypt = require("bcrypt");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_DEMO_SEED !== "true"
  ) {
    throw new Error("Set ALLOW_DEMO_SEED=true to seed a production database.");
  }

  const password = process.env.ROTAPLATFORM_DEMO_PASSWORD ?? "RotaDemo123!";
  const passwordHash = await bcrypt.hash(password, 12);
  const region = await prisma.rotaRegion.upsert({
    where: { code: "MARMARA" },
    create: { code: "MARMARA", name: "Marmara" },
    update: { name: "Marmara" },
  });
  const province = await prisma.rotaProvince.upsert({
    where: {
      regionId_code: { regionId: region.id, code: "ISTANBUL" },
    },
    create: { regionId: region.id, code: "ISTANBUL", name: "İstanbul" },
    update: { name: "İstanbul" },
  });
  const site = await prisma.rotaSite.upsert({
    where: { code: "TM-EF-132201" },
    create: {
      regionId: region.id,
      provinceId: province.id,
      code: "TM-EF-132201",
      mapPinCode: "TM-EF-132201",
      name: "İstanbul Demo Sahası",
      address: "İstanbul demo saha adresi",
      latitude: 41.0082,
      longitude: 28.9784,
    },
    update: {},
  });

  const teamMembers = [
    { key: "emir", displayName: "Emir" },
    { key: "gulsima", displayName: "Gülsima" },
    { key: "asli", displayName: "Aslı" },
  ];
  const roleTemplates = [
    { role: "superadmin", label: "Süperadmin" },
    { role: "region_manager", label: "Marmara Bölge Sorumlusu" },
    { role: "province_manager", label: "İstanbul İl Sorumlusu" },
    { role: "field_manager", label: "İstanbul Saha Sorumlusu" },
    { role: "user", label: "Saha Kullanıcısı" },
  ];
  const users = teamMembers.flatMap((member) =>
    roleTemplates.map((template) => ({
      key: `${member.key}_${template.role}`,
      email: `${member.key}.${template.role}@rota.demo`,
      username: `${member.key}_${template.role}`,
      role: template.role,
      fullName: `${member.displayName} ${template.label}`,
    })),
  );

  const seededUsers = {};
  for (const input of users) {
    const user = await prisma.user.upsert({
      where: { email: input.email },
      create: {
        email: input.email,
        username: input.username,
        passwordHash,
        role: input.role,
      },
      update: { username: input.username, passwordHash, role: input.role },
    });
    seededUsers[input.key] = user;

    if (input.role !== "superadmin") {
      await prisma.rotaPersonnelProfile.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          fullName: input.fullName,
          regionId: region.id,
          provinceId: input.role === "region_manager" ? undefined : province.id,
          siteId:
            input.role === "field_manager" || input.role === "user"
              ? site.id
              : undefined,
        },
        update: {
          fullName: input.fullName,
          regionId: region.id,
          provinceId: input.role === "region_manager" ? null : province.id,
          siteId:
            input.role === "field_manager" || input.role === "user"
              ? site.id
              : null,
          availabilityStatus: "available",
        },
      });
    }
  }

  await prisma.rotaVehicle.upsert({
    where: { plate: "34 RTA 001" },
    create: {
      plate: "34 RTA 001",
      model: "Ford Transit",
      regionId: region.id,
      provinceId: province.id,
      siteId: site.id,
      latitude: 41.012,
      longitude: 28.981,
    },
    update: { siteId: site.id },
  });
  await prisma.rotaVehicle.upsert({
    where: { plate: "34 RTA 002" },
    create: {
      plate: "34 RTA 002",
      model: "Renault Master",
      regionId: region.id,
      provinceId: province.id,
      siteId: site.id,
      latitude: 41.015,
      longitude: 28.975,
    },
    update: { siteId: site.id },
  });

  const creator = seededUsers.emir_superadmin;
  await prisma.rotaWorkOrder.upsert({
    where: { code: "DEMO-TM-EF-001" },
    create: {
      code: "DEMO-TM-EF-001",
      title: "Demo saha kontrolü",
      description: "Rota Platform uçtan uca iş kabulü için demo iş emri.",
      operator: "turkcell_mobile",
      workType: "site_inspection",
      regionId: region.id,
      provinceId: province.id,
      siteId: site.id,
      mapPinCode: site.mapPinCode,
      address: site.address,
      latitude: site.latitude,
      longitude: site.longitude,
      vehicleRequired: true,
      createdById: creator.id,
      audits: {
        create: {
          action: "created",
          actorId: creator.id,
          actorRole: "superadmin",
        },
      },
    },
    update: {},
  });

  console.log(
    "Rota Platform demo seed completed: 15 team-role accounts, 1 site, 2 vehicles, 1 work order.",
  );
}

main()
  .catch((error) => {
    console.error(`Rota Platform demo seed failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
