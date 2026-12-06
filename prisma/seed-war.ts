// Seeds season 1 of the faction war "Ash & Crown" with week 1 open (pilot episodes from docs/war/pilot-*.md).
// Run: npm run db:seed-war   (safe to re-run: it replaces only this season)
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const SLUG = "ash-and-crown";

const BIBLE = `Ash & Crown (Пепел и Корона): dark medieval fantasy war drama. Two nations fight over the border river Sorna and 8 provinces.
BLUE — The Frost Throne of Helm: northern kingdom, steel and snow, blue banners with a white snowflake. Leader: Lord Marshal Edric Vale (50, grey-haired, tired, honourable). Sir Corvin (35, bald, scarred, hot-headed deputy). Maeve (40, healer and adviser, cautious).
RED — The Crimson League of Assar: southern merchant republic, desert, copper and silk, crimson and gold banners. Leader: Commander Mara Kest (38, scar through the left eyebrow, brilliant and ruthless). Taren Kest (32, her brother and spymaster, smiling, secretive). Magister Osso (60, treasurer, counts coins not men).
SECRET: Edric and Mara are secret lovers. Edric keeps her note sealed in red wax signed "M."; Taren intercepted Edric's reply "For M.".
Tone: grim, cinematic, adult characters, no graphic gore, no explicit sex.`;

function script(file: string) {
  const p = path.join(process.cwd(), "docs", "war", file);
  return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "";
}

async function main() {
  const admin = await prisma.user.findFirst({ where: { role: "ADMIN" } });
  await prisma.warSeason.deleteMany({ where: { slug: SLUG } });
  const season = await prisma.warSeason.create({
    data: {
      slug: SLUG,
      titleEn: "Ash & Crown",
      titleRu: "Пепел и Корона",
      taglineEn: "Two armies write one war.",
      taglineRu: "Две армии пишут одну войну.",
      bible: BIBLE,
      frontA: 4,
      factions: {
        create: [
          { key: "A", nameEn: "The Frost Throne", nameRu: "Ледяной Престол", mottoEn: "Winter does not kneel", mottoRu: "Зима не преклоняет колен", leader: "Edric Vale", hue: 212, army: 64, supplies: 55, morale: 58, intel: 20 },
          { key: "B", nameEn: "The Crimson League", nameRu: "Багряная Лига", mottoEn: "Everything has a price", mottoRu: "У всего есть цена", leader: "Mara Kest", hue: 352, army: 58, supplies: 70, morale: 62, intel: 35 },
        ],
      },
    },
    include: { factions: true },
  });
  const A = season.factions.find((f) => f.key === "A")!;
  const B = season.factions.find((f) => f.key === "B")!;
  const now = new Date();
  const turn = await prisma.warTurn.create({ data: { seasonId: season.id, number: 1, status: "OPEN", closesAt: new Date(now.getTime() + 4 * 86400_000) } });

  await prisma.warOption.createMany({
    data: [
      { turnId: turn.id, factionId: A.id, kind: "STRATEGY", action: "ATTACK", labelEn: "Attack the ford at dawn", labelRu: "Атаковать брод на рассвете" },
      { turnId: turn.id, factionId: A.id, kind: "STRATEGY", action: "DEFEND", labelEn: "Hold the walls", labelRu: "Держать стены" },
      { turnId: turn.id, factionId: A.id, kind: "STRATEGY", action: "RAID", labelEn: "Burn their supply wagons", labelRu: "Сжечь их обозы" },
      { turnId: turn.id, factionId: A.id, kind: "DRAMA", labelEn: "Secretly meet “M.”", labelRu: "Тайно встретиться с «М.»" },
      { turnId: turn.id, factionId: A.id, kind: "DRAMA", labelEn: "Burn the note", labelRu: "Сжечь записку" },
      { turnId: turn.id, factionId: B.id, kind: "STRATEGY", action: "ATTACK", labelEn: "Strike first", labelRu: "Ударить первыми" },
      { turnId: turn.id, factionId: B.id, kind: "STRATEGY", action: "INTRIGUE", labelEn: "Plot: Taren enters their camp", labelRu: "Заговор: Тарен идёт в их лагерь" },
      { turnId: turn.id, factionId: B.id, kind: "STRATEGY", action: "DEFEND", labelEn: "A trap at the ford", labelRu: "Ловушка у брода" },
      { turnId: turn.id, factionId: B.id, kind: "DRAMA", labelEn: "Secretly answer Edric", labelRu: "Тайно ответить Эдрику" },
      { turnId: turn.id, factionId: B.id, kind: "DRAMA", labelEn: "Show the council and find the traitor", labelRu: "Показать совету и найти предателя" },
    ],
  });

  // Pilot videos: drop finished files into storage/videos/war/ as blue-ep1.mp4 / red-ep1.mp4 and re-run (or upload in /admin/war).
  const vid = (name: string) => (fs.existsSync(path.join(process.cwd(), "storage", "videos", "war", name)) ? `storage:videos/war/${name}` : null);
  await prisma.warEpisode.createMany({
    data: [
      { seasonId: season.id, factionId: A.id, view: "A", turnNumber: 1, titleEn: "The Note with the Red Seal", titleRu: "Записка с красной печатью", script: script("pilot-blue.md"), videoUrl: vid("blue-ep1.mp4"), publishedAt: now },
      { seasonId: season.id, factionId: B.id, view: "B", turnNumber: 1, titleEn: "The Intercepted Letter", titleRu: "Перехваченное письмо", script: script("pilot-red.md"), videoUrl: vid("red-ep1.mp4"), publishedAt: now },
    ],
  });

  // Demo crowd so the HQ isn't empty: a few existing users join each side.
  const users = await prisma.user.findMany({ where: { role: { not: "ADMIN" }, banned: false }, take: 12, orderBy: { createdAt: "asc" } });
  for (const [i, u] of users.entries()) {
    await prisma.warMember.create({ data: { userId: u.id, seasonId: season.id, factionId: i % 2 ? B.id : A.id, renown: (12 - i) * 4 } });
  }
  console.log(`War season "${season.titleEn}" seeded: week 1 open, ${users.length} demo soldiers.${admin ? ` Admin: ${admin.email} → /admin/war` : ""}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
