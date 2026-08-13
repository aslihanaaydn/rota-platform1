const bcrypt = require("bcrypt");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const demoLocations = [
  {
    region: ["MARMARA", "Marmara"],
    province: ["ISTANBUL", "İstanbul", "34"],
    latitude: 41.0082,
    longitude: 28.9784,
  },
  {
    region: ["MARMARA", "Marmara"],
    province: ["BURSA", "Bursa", "16"],
    latitude: 40.1885,
    longitude: 29.061,
  },
  {
    region: ["EGE", "Ege"],
    province: ["IZMIR", "İzmir", "35"],
    latitude: 38.4237,
    longitude: 27.1428,
  },
  {
    region: ["EGE", "Ege"],
    province: ["MUGLA", "Muğla", "48"],
    latitude: 37.2153,
    longitude: 28.3636,
  },
  {
    region: ["AKDENIZ", "Akdeniz"],
    province: ["ANTALYA", "Antalya", "07"],
    latitude: 36.8969,
    longitude: 30.7133,
  },
  {
    region: ["AKDENIZ", "Akdeniz"],
    province: ["ADANA", "Adana", "01"],
    latitude: 37.0,
    longitude: 35.3213,
  },
  {
    region: ["IC_ANADOLU", "İç Anadolu"],
    province: ["ANKARA", "Ankara", "06"],
    latitude: 39.9334,
    longitude: 32.8597,
  },
  {
    region: ["IC_ANADOLU", "İç Anadolu"],
    province: ["KONYA", "Konya", "42"],
    latitude: 37.8746,
    longitude: 32.4932,
  },
  {
    region: ["KARADENIZ", "Karadeniz"],
    province: ["SAMSUN", "Samsun", "55"],
    latitude: 41.2867,
    longitude: 36.33,
  },
  {
    region: ["KARADENIZ", "Karadeniz"],
    province: ["TRABZON", "Trabzon", "61"],
    latitude: 41.0027,
    longitude: 39.7168,
  },
  {
    region: ["DOGU_ANADOLU", "Doğu Anadolu"],
    province: ["ERZURUM", "Erzurum", "25"],
    latitude: 39.9055,
    longitude: 41.2658,
  },
  {
    region: ["DOGU_ANADOLU", "Doğu Anadolu"],
    province: ["MALATYA", "Malatya", "44"],
    latitude: 38.3552,
    longitude: 38.3095,
  },
  {
    region: ["GUNEYDOGU_ANADOLU", "Güneydoğu Anadolu"],
    province: ["GAZIANTEP", "Gaziantep", "27"],
    latitude: 37.0662,
    longitude: 37.3833,
  },
  {
    region: ["GUNEYDOGU_ANADOLU", "Güneydoğu Anadolu"],
    province: ["DIYARBAKIR", "Diyarbakır", "21"],
    latitude: 37.9144,
    longitude: 40.2306,
  },
];

const operators = [
  "turkcell_mobile",
  "vodafone_mobile",
  "turkcell_fixed",
  "vodafone_fixed",
];
const workTypes = [
  "fuel_supply",
  "fault_response",
  "periodic_maintenance",
  "site_inspection",
];
const workTitles = [
  "Jeneratör yakıt ikmali",
  "Baz istasyonu arıza müdahalesi",
  "Periyodik saha bakımı",
  "Enerji ve güvenlik kontrolü",
];
const vehicleModels = [
  "Ford Transit",
  "Renault Master",
  "Fiat Doblo",
  "Toyota Hilux",
];

async function upsertLocationData() {
  const locations = [];
  for (const [locationIndex, input] of demoLocations.entries()) {
    const [regionCode, regionName] = input.region;
    const [provinceCode, provinceName, plateCode] = input.province;
    const region = await prisma.rotaRegion.upsert({
      where: { code: regionCode },
      create: { code: regionCode, name: regionName },
      update: { name: regionName },
    });
    const province = await prisma.rotaProvince.upsert({
      where: { regionId_code: { regionId: region.id, code: provinceCode } },
      create: { regionId: region.id, code: provinceCode, name: provinceName },
      update: { name: provinceName },
    });

    for (let siteNumber = 1; siteNumber <= 2; siteNumber += 1) {
      const suffix = String(siteNumber).padStart(3, "0");
      const code = `TM-${provinceCode}-${suffix}`;
      const site = await prisma.rotaSite.upsert({
        where: { code },
        create: {
          regionId: region.id,
          provinceId: province.id,
          code,
          mapPinCode: code,
          name: `${provinceName} ${siteNumber}. Demo Sahası`,
          address: `${provinceName} demo operasyon adresi ${siteNumber}`,
          latitude: input.latitude + siteNumber * 0.012,
          longitude: input.longitude + siteNumber * 0.012,
        },
        update: {
          regionId: region.id,
          provinceId: province.id,
          name: `${provinceName} ${siteNumber}. Demo Sahası`,
          address: `${provinceName} demo operasyon adresi ${siteNumber}`,
        },
      });
      locations.push({
        locationIndex,
        plateCode,
        region,
        province,
        site,
      });
    }
  }
  return locations;
}

async function upsertUsers(primaryLocation, passwordHash) {
  const teamMembers = [
    { key: "emir", legacyKey: "emir", displayName: "Emir" },
    { key: "sima", legacyKey: "gulsima", displayName: "Gulsima" },
    { key: "asli", legacyKey: "asli", displayName: "Asli" },
  ];
  for (const member of teamMembers) {
    const normalEmail = `${member.key}.personel@rota.demo`;
    const globalEmail = `${member.key}.superpersonel@rota.demo`;
    const [normalUser, globalUser] = await Promise.all([
      prisma.user.findUnique({ where: { email: normalEmail } }),
      prisma.user.findUnique({ where: { email: globalEmail } }),
    ]);
    if (
      normalUser &&
      globalUser &&
      normalUser.createdAt < globalUser.createdAt
    ) {
      const temporaryEmail = `scope-migration-${normalUser.id}@invalid.local`;
      const temporaryUsername = `scope_migration_${normalUser.id.replaceAll("-", "")}`;
      await prisma.$transaction([
        prisma.user.update({
          where: { id: normalUser.id },
          data: { email: temporaryEmail, username: temporaryUsername },
        }),
        prisma.user.update({
          where: { id: globalUser.id },
          data: {
            email: normalEmail,
            username: `${member.key}_personel`,
          },
        }),
        prisma.user.update({
          where: { id: normalUser.id },
          data: {
            email: globalEmail,
            username: `${member.key}_superpersonel`,
          },
        }),
      ]);
    }
  }
  const roleTemplates = [
    { role: "superadmin", slug: "admin", label: "Superadmin" },
    { role: "region_manager", slug: "bolge", label: "Bolge Sorumlusu" },
    {
      role: "region_manager",
      key: "global_region_manager",
      slug: "superbolge",
      label: "Super Bolge Sorumlusu",
      isGlobalScope: true,
    },
    { role: "province_manager", slug: "il", label: "Il Sorumlusu" },
    {
      role: "province_manager",
      key: "global_province_manager",
      slug: "superil",
      label: "Super Il Sorumlusu",
      isGlobalScope: true,
    },
    { role: "field_manager", slug: "saha", label: "Saha Sorumlusu" },
    {
      role: "field_manager",
      key: "global_field_manager",
      slug: "supersaha",
      label: "Super Saha Sorumlusu",
      isGlobalScope: true,
    },
    {
      role: "user",
      key: "global_personnel",
      slug: "superpersonel",
      label: "Superpersonel",
      isGlobalScope: true,
    },
    { role: "user", slug: "personel", label: "Saha Personeli" },
  ];
  const users = teamMembers.flatMap((member) =>
    roleTemplates.map((template) => ({
      key: `${member.key}_${template.key ?? template.role}`,
      legacyEmail: `${member.legacyKey}.${template.key ?? template.role}@rota.demo`,
      email: `${member.key}.${template.slug}@rota.demo`,
      username: `${member.key}_${template.slug}`,
      role: template.role,
      fullName: `${member.displayName} ${template.label}`,
      isGlobalScope: template.isGlobalScope ?? false,
    })),
  );

  const seededUsers = {};
  for (const input of users) {
    const matches = await prisma.user.findMany({
      where: { email: { in: [input.email, input.legacyEmail] } },
    });
    if (matches.length > 1) {
      throw new Error(
        `Both legacy and simplified demo accounts exist for ${input.email}.`,
      );
    }
    const data = {
      email: input.email,
      username: input.username,
      passwordHash,
      role: input.role,
    };
    const user = matches[0]
      ? await prisma.user.update({ where: { id: matches[0].id }, data })
      : await prisma.user.create({ data });
    seededUsers[input.key] = user;

    if (input.role !== "superadmin") {
      await prisma.rotaPersonnelProfile.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          fullName: input.fullName,
          regionId: primaryLocation.region.id,
          provinceId:
            input.role === "region_manager"
              ? undefined
              : primaryLocation.province.id,
          siteId: ["field_manager", "user"].includes(input.role)
            ? primaryLocation.site.id
            : undefined,
          isGlobalScope: input.isGlobalScope ?? false,
        },
        update: {
          fullName: input.fullName,
          regionId: primaryLocation.region.id,
          provinceId:
            input.role === "region_manager"
              ? null
              : primaryLocation.province.id,
          siteId: ["field_manager", "user"].includes(input.role)
            ? primaryLocation.site.id
            : null,
          isGlobalScope: input.isGlobalScope ?? false,
        },
      });
    }
  }
  return seededUsers;
}

async function upsertPersonnelQualifications(seededUsers, verifier) {
  const allQualifications = [
    ["ISG-TEMEL", "Temel ISG"],
    ["EHLIYET-B", "B sınıfı sürücü belgesi"],
    ["ELEKTRIK-GUVENLIK", "Elektrik güvenliği"],
    ["YANICI-MADDE-GUVENLIK", "Yanıcı madde güvenliği"],
    ["BAKIM-TEKNIK", "Teknik bakım yetkinliği"],
  ];
  const qualificationSets = {
    emir: [
      ["ISG-TEMEL", "Temel ISG"],
      ["EHLIYET-B", "B sınıfı sürücü belgesi"],
      ["ELEKTRIK-GUVENLIK", "Elektrik güvenliği"],
    ],
    sima: [
      ["ISG-TEMEL", "Temel ISG"],
      ["YANICI-MADDE-GUVENLIK", "Yanıcı madde güvenliği"],
      ["BAKIM-TEKNIK", "Teknik bakım yetkinliği"],
    ],
    asli: [
      ["ISG-TEMEL", "Temel ISG"],
      ["EHLIYET-B", "B sınıfı sürücü belgesi"],
      ["ELEKTRIK-GUVENLIK", "Elektrik güvenliği"],
      ["YANICI-MADDE-GUVENLIK", "Yanıcı madde güvenliği"],
      ["BAKIM-TEKNIK", "Teknik bakım yetkinliği"],
    ],
  };
  for (const member of Object.keys(qualificationSets)) {
    for (const userKey of [`${member}_user`, `${member}_global_personnel`]) {
      const profile = await prisma.rotaPersonnelProfile.findUnique({
        where: { userId: seededUsers[userKey].id },
      });
      if (!profile) continue;
      const desiredQualifications = userKey.endsWith("_global_personnel")
        ? allQualifications
        : qualificationSets[member];
      await prisma.rotaPersonnelQualification.deleteMany({
        where: {
          personnelId: profile.id,
          code: { notIn: desiredQualifications.map(([code]) => code) },
        },
      });
      for (const [code, title] of desiredQualifications) {
        await prisma.rotaPersonnelQualification.upsert({
          where: { personnelId_code: { personnelId: profile.id, code } },
          create: {
            personnelId: profile.id,
            code,
            title,
            verifiedAt: new Date(),
            verifiedById: verifier.id,
          },
          update: {
            title,
            expiresAt: null,
            verifiedAt: new Date(),
            verifiedById: verifier.id,
          },
        });
      }
    }
  }
}

async function upsertFleetAndWorkOrders(locations, seededUsers, creator) {
  const globalPersonnel = await prisma.rotaPersonnelProfile.findMany({
    where: {
      userId: {
        in: [
          seededUsers.emir_global_personnel.id,
          seededUsers.sima_global_personnel.id,
          seededUsers.asli_global_personnel.id,
        ],
      },
    },
    select: { id: true },
  });
  const localPersonnel = await prisma.rotaPersonnelProfile.findMany({
    where: {
      userId: {
        in: [
          seededUsers.emir_user.id,
          seededUsers.sima_user.id,
          seededUsers.asli_user.id,
        ],
      },
    },
    select: { id: true, siteId: true },
  });
  for (const [index, location] of locations.entries()) {
    const locationVehicles = [];
    for (let vehicleNumber = 1; vehicleNumber <= 2; vehicleNumber += 1) {
      const plate = `${location.plateCode} RTA ${String(index * 2 + vehicleNumber).padStart(3, "0")}`;
      const vehicle = await prisma.rotaVehicle.upsert({
        where: { plate },
        create: {
          plate,
          model: vehicleModels[(index + vehicleNumber) % vehicleModels.length],
          regionId: location.region.id,
          provinceId: location.province.id,
          siteId: location.site.id,
          latitude: Number(location.site.latitude) + vehicleNumber * 0.002,
          longitude: Number(location.site.longitude) + vehicleNumber * 0.002,
        },
        update: {
          regionId: location.region.id,
          provinceId: location.province.id,
          siteId: location.site.id,
        },
      });
      locationVehicles.push(vehicle);
    }

    const operator = operators[index % operators.length];
    const workType = workTypes[index % workTypes.length];
    const code = `DEMO-WO-${String(index + 1).padStart(3, "0")}`;
    const workOrder = await prisma.rotaWorkOrder.upsert({
      where: { code },
      create: {
        code,
        title: workTitles[index % workTitles.length],
        description: `${location.site.name} için built-in demo iş emri.`,
        operator,
        workType,
        regionId: location.region.id,
        provinceId: location.province.id,
        siteId: location.site.id,
        mapPinCode: location.site.mapPinCode,
        address: location.site.address,
        latitude: location.site.latitude,
        longitude: location.site.longitude,
        vehicleRequired: index % 3 !== 0,
        createdById: creator.id,
        audits: {
          create: {
            action: "created",
            actorId: creator.id,
            actorRole: "superadmin",
          },
        },
        integrationEvents: {
          create: { type: "work_order_created", payload: {} },
        },
      },
      update: {},
    });
    const requirements = [
      { code: "ISG-TEMEL", title: "Temel ISG", scope: "every_member" },
      ...(workType === "fault_response"
        ? [
            {
              code: "ELEKTRIK-GUVENLIK",
              title: "Elektrik guvenligi",
              scope: "at_least_one",
            },
          ]
        : workType === "fuel_supply"
          ? [
              {
                code: "YANICI-MADDE-GUVENLIK",
                title: "Yanici madde guvenligi",
                scope: "at_least_one",
              },
            ]
          : workType === "periodic_maintenance"
            ? [
                {
                  code: "BAKIM-TEKNIK",
                  title: "Teknik bakim yetkinligi",
                  scope: "at_least_one",
                },
              ]
            : []),
      ...(index % 3 !== 0
        ? [
            {
              code: "EHLIYET-B",
              title: "B sinifi surucu belgesi",
              scope: "at_least_one",
            },
          ]
        : []),
    ];
    for (const requirement of requirements) {
      await prisma.rotaWorkOrderQualificationRequirement.upsert({
        where: {
          workOrderId_code: {
            workOrderId: workOrder.id,
            code: requirement.code,
          },
        },
        create: { workOrderId: workOrder.id, ...requirement },
        update: { title: requirement.title, scope: requirement.scope },
      });
    }
    const matchingLocalPersonnel = localPersonnel.filter(
      (personnel) => personnel.siteId === location.site.id,
    );
    await prisma.rotaWorkOrderCandidate.deleteMany({
      where: {
        workOrderId: workOrder.id,
        personnelId: { in: localPersonnel.map((personnel) => personnel.id) },
        status: "pending",
        ...(matchingLocalPersonnel.length
          ? {
              personnelId: {
                in: localPersonnel.map((personnel) => personnel.id),
                notIn: matchingLocalPersonnel.map((personnel) => personnel.id),
              },
            }
          : {}),
      },
    });
    await prisma.rotaWorkOrderCandidate.createMany({
      data: [...globalPersonnel, ...matchingLocalPersonnel].map(
        (personnel) => ({
          workOrderId: workOrder.id,
          personnelId: personnel.id,
          assignedById: creator.id,
        }),
      ),
      skipDuplicates: true,
    });
    await prisma.rotaWorkOrderEligibleVehicle.createMany({
      data: locationVehicles.map((vehicle) => ({
        workOrderId: workOrder.id,
        vehicleId: vehicle.id,
        addedById: creator.id,
      })),
      skipDuplicates: true,
    });
  }
}

async function main() {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_DEMO_SEED !== "true"
  ) {
    throw new Error("Set ALLOW_DEMO_SEED=true to seed a production database.");
  }
  const password = process.env.ROTAPLATFORM_DEMO_PASSWORD ?? "rota1234";
  const passwordHash = await bcrypt.hash(password, 12);
  const locations = await upsertLocationData();
  const seededUsers = await upsertUsers(locations[0], passwordHash);
  await upsertPersonnelQualifications(seededUsers, seededUsers.emir_superadmin);
  await upsertFleetAndWorkOrders(
    locations,
    seededUsers,
    seededUsers.emir_superadmin,
  );
  console.log(
    "Rota Platform demo seed completed: 27 accounts, 7 regions, 14 provinces, 28 sites, 56 vehicles, 28 work orders.",
  );
}

main()
  .catch((error) => {
    console.error(`Rota Platform demo seed failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
