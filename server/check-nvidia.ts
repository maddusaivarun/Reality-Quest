process.env.NODE_ENV="test";
export {};
process.env.DB_PATH = ":memory:";
const { generateDraft } = await import("./nvidia.ts");
const { Invalid } = await import("./db.ts");
try {
  await generateDraft({
    zone: "Campus",
    category: "Teamwork",
    difficulty: "School",
  });
  console.log(
    "NVIDIA connected. A valid mission draft was received and discarded.",
  );
} catch (e) {
  console.error(e instanceof Invalid ? e.message : "NVIDIA check failed.");
  process.exitCode = 1;
}
