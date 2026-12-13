"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { fadeUp, btnPrimary } from "@/components/ui";

const SECTIONS: [string, string[]][] = [
  ["Long pitch — আন্তর্জাতিক নিয়ম", [
    "সব নিয়ম আন্তর্জাতিক cricket-এর মতোই, কোনো বদল নেই।",
    "No ball-এর পরের ball free hit — run out ছাড়া out হয় না।",
    "Bowling quota automatic: একজন bowler সর্বোচ্চ মোট over-এর পাঁচ ভাগের এক ভাগ। 20 over-এ 4, 10 over-এ 2, 50 over-এ 10।",
    "একজন bowler পরপর 2 over করতে পারবেন না।",
  ]],
  ["Short pitch — এলাকার নিয়ম", [
    "নিয়ম প্রায় একই, শুধু দুটো পার্থক্য।",
    "No ball-এর পরে free hit নেই।",
    "Legal ball-এ 6 মারলেই batter OUT — ওই ball-এ কোনো run যোগ হবে না, wicket পড়বে। (No ball-এ 6 মারলে out নয়, run গণনা হবে।)",
    "Bowling quota admin নিজে ঠিক করেন: সাধারণভাবে একজন সর্বোচ্চ কয় over, কয়জন তার বেশি করতে পারবেন, আর তাঁরা সর্বোচ্চ কয় over পর্যন্ত। যেমন 8 over-এ একজন 3, বাকিরা সর্বোচ্চ 2; 10 over-এ দুজন 3 করে; 12 over-এ একজন 4, বাকিরা সর্বোচ্চ 3।",
    "Match শুরু হয়ে গেলে quota আর বদলানো যায় না। Quota শেষ হলে system ওই bowler-কে আর select করতেই দেবে না।",
  ]],
  ["দুই ধরনের খেলাতেই", [
    "Wide আর no ball legal ball নয় — over শেষ হতে 6টা legal ball লাগবে।",
    "একজন bowler পরপর 2 over করতে পারবেন না।",
    "Points table: জয় 2 point, tie 1 point। NRR-এ all out হলে পুরো over খেলেছে ধরা হয়।",
    "ভুল ball দিলে undo করে ঠিক করা যায়।",
  ]],
  ["Guest mode আর Supervisor login", [
    "Guest (login ছাড়া): সবকিছু চলবে — tournament, match, scoring। কিন্তু data থাকবে শুধু এই browser-এ, অন্য কেউ live score দেখতে পারবে না।",
    "Supervisor login (phase 2-তে আসছে): যিনি tournament বানাবেন তিনি owner — পূর্ণ control তাঁর হাতে, scorer তিনিই ঠিক করে দেবেন। Data যাবে cloud-এ, public live link-এ সবাই score দেখতে পারবে, record থাকবে স্থায়ীভাবে।",
    "Opponent team link খুলে login করলে live score দেখতে পারবেন, কিন্তু score বদলাতে পারবেন না — owner scorer-এর অনুমতি দিলেই কেবল পারবেন। এক সময়ে একজন scorer-ই ball entry দিতে পারবেন, যাতে দুই দিক থেকে একই ball দুবার না ওঠে।",
    "Public viewer-দের login লাগবে না — link থাকলেই live score দেখা যাবে।",
    "Guest data আর account data কখনো নিজে নিজে মিশবে না। পরে login করলে guest tournament account-এ import করার option আলাদাভাবে দেওয়া হবে।",
  ]],
];

export default function Rules() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <motion.div {...fadeUp}>
        <h1 className="text-3xl font-extrabold tracking-tight">খেলার নিয়ম</h1>
        <p className="mt-1.5 text-muted">Match বানানোর সময় long pitch না short pitch বেছে নিলেই system ওই নিয়মেই হিসাব রাখবে।</p>
      </motion.div>
      <div className="mt-7 space-y-4">
        {SECTIONS.map(([title, points], i) => (
          <motion.section key={title} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.05 }}
            className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="mb-3 text-lg font-extrabold">{title}</h2>
            <ul className="space-y-2 text-[15px] leading-relaxed">
              {points.map((p) => (
                <li key={p} className="flex gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />{p}
                </li>
              ))}
            </ul>
          </motion.section>
        ))}
      </div>
      <Link href="/create" className={`${btnPrimary} mt-7 min-h-14 w-full text-lg`}>খেলা শুরু করুন</Link>
    </div>
  );
}
