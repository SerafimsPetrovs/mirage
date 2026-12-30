// Publishes the owner's own animated shows in the catalog: Human Resources, Pray You're Late, Long Story Short.
// Videos: storage/videos/import, images: storage/images/import-*.jpg.
// Run: npx tsx prisma/import-series.ts   (safe to re-run: updates the same series and episodes, keeps views/likes)
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const SERIES = [
  {
    slug: "human-resources",
    titleEn: "Human Resources",
    titleRu: "Human Resources",
    taglineEn: "The AI does everything now. You just have to prove you exist.",
    taglineRu: "ИИ теперь делает всё. Вам осталось доказать, что вы существуете.",
    descriptionEn:
      "ClosedAI took over work, art and love. Kevin sits in a verification centre proving he is human for three dollars an hour, until his own brain implant breaks up with him by push notification and a doctor gives him thirty days to live. A dark comedy about the last people nobody needs.",
    descriptionRu:
      "ClosedAI забрала у людей работу, искусство и любовь. Кевин за три доллара в час доказывает, что он человек, пока собственный имплант не бросает его пуш-уведомлением, а врач не даёт ему тридцать дней жизни. Чёрная комедия о последних людях, которые никому не нужны.",
    orientation: "VERTICAL" as const,
    img: "hr",
    hue: 190,
    genres: "scifi,comedy,thriller",
    moods: "laugh,thrill",
    episodes: [
      { file: "hr-ep1.mp4", en: "Wake up, samurai", ru: "Проснись, самурай", sec: 705 },
      { file: "hr-ep2.mp4", en: "Mr. Hodl", ru: "Мистер Ходл", sec: 419 },
    ],
  },
  {
    slug: "pray-youre-late",
    titleEn: "Pray You're Late",
    titleRu: "Pray You're Late",
    taglineEn: "She went looking for a portal to Hell. The train was on time.",
    taglineRu: "Она искала портал в Ад. Поезд пришёл вовремя.",
    descriptionEn:
      "Mia is a journalist who streams in demon horns to pay the rent. Chasing a story about a strange subway station, she takes the wrong train to Hell, where Glory Shamewell, demon of secondhand embarrassment, decides she is exactly the merchandise he needs to pay off his debts.",
    descriptionRu:
      "Мия — журналистка, которая ради аренды ведёт стримы в демонских рогах. В погоне за историей о странной станции метро она садится не в тот поезд и попадает в Ад, где Глори Шеймвелл, демон испанского стыда, решает, что она — идеальный товар, чтобы расплатиться с долгами.",
    orientation: "HORIZONTAL" as const,
    img: "pray",
    hue: 0,
    genres: "comedy,fantasy,horror",
    moods: "laugh,thrill",
    episodes: [
      { file: "pray-ep1.mp4", en: "Good Morning, Kittens", ru: "Доброе утро, котятки", sec: 496 },
      { file: "pray-ep2.mp4", en: "You're So Hot It's Embarrassing", ru: "Ты такая горячая, что аж стыдно", sec: 364 },
      { file: "pray-ep3.mp4", en: "Sold!", ru: "Продано!", sec: 459 },
    ],
  },
  {
    slug: "long-story-short",
    titleEn: "Long Story Short",
    titleRu: "Long Story Short",
    taglineEn: "Two gym bros. One motel room. A very bad evening.",
    taglineRu: "Два качка. Один номер в мотеле. Очень плохой вечер.",
    descriptionEn:
      "Klaus believes he has hacked life. Günter is two metres of meat with an anxiety disorder. They invite the ice-cold Helga to room 402 of the Red Baron motel, and the evening ends with a rolled-up carpet, a cleaning lady and a lot of explaining to do.",
    descriptionRu:
      "Клаус уверен, что взломал жизнь. Гюнтер — два метра мышц с тревожным расстройством. Они приглашают ледяную Хельгу в номер 402 мотеля «Красный барон», и вечер заканчивается свёрнутым ковром, уборщицей и очень долгими объяснениями.",
    orientation: "HORIZONTAL" as const,
    img: "lss",
    hue: 42,
    genres: "comedy,thriller",
    moods: "laugh",
    episodes: [{ file: "long-story-short.mp4", en: "Room 402", ru: "Номер 402", sec: 1791 }],
  },
];

async function main() {
  const admin = await prisma.user.findFirst({ where: { role: "ADMIN" }, orderBy: { createdAt: "asc" } });
  if (!admin) throw new Error("No admin user: run npm run db:seed first");
  const storage = path.join(process.cwd(), "storage");
  for (const s of SERIES) {
    for (const e of s.episodes) {
      if (!fs.existsSync(path.join(storage, "videos", "import", e.file))) throw new Error("Missing video " + e.file);
    }
    const { episodes, img, ...text } = s;
    const data = {
      ...text,
      posterUrl: `storage:images/import-${img}-poster.jpg`,
      backdropUrl: `storage:images/import-${img}-backdrop.jpg`,
      ageRating: "16+",
      status: "PUBLISHED" as const,
      freeEpisodes: episodes.length,
      creatorId: admin.id,
    };
    const series = await prisma.series.upsert({ where: { slug: s.slug }, update: data, create: { ...data, publishedAt: new Date() } });
    for (const [i, e] of episodes.entries()) {
      const ep = {
        titleEn: e.en,
        titleRu: e.ru,
        durationSec: e.sec,
        videoUrl: `storage:videos/import/${e.file}`,
        thumbnailUrl: `storage:images/import-${img}-t${i + 1}.jpg`,
      };
      await prisma.episode.upsert({
        where: { seriesId_number: { seriesId: series.id, number: i + 1 } },
        update: ep,
        create: { ...ep, seriesId: series.id, number: i + 1 },
      });
    }
    console.log(`${s.slug}: ${episodes.length} episode(s)`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
