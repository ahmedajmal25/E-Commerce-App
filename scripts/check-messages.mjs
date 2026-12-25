// Every language must have the same texts, with the same {placeholders} and <tags>.
import { existsSync, readdirSync, readFileSync } from "node:fs";

const NAMESPACES = readdirSync("messages/en").map((file) => file.replace(".json", ""));
let problems = 0;

function read(language, namespace) {
  const path = `messages/${language}/${namespace}.json`;
  return existsSync(path) ? flatten(JSON.parse(readFileSync(path, "utf8"))) : {};
}

function flatten(value, path = "") {
  if (typeof value === "string") return { [path]: value };
  return Object.assign(
    {},
    ...Object.entries(value).map(([key, inner]) => flatten(inner, path ? `${path}.${key}` : key))
  );
}

function parts(text) {
  const found = text.match(/\{\s*\w+(?=\s*[,}])|<\w+>/g) ?? [];
  return [...new Set(found.map((part) => part.replace(/\s/g, "")))].sort().join(" ");
}

for (const namespace of NAMESPACES) {
  const english = read("en", namespace);
  for (const language of ["de", "fr", "es"]) {
    const texts = read(language, namespace);
    const report = (key, problem) => {
      problems += 1;
      console.error(`${language}/${namespace}.json  ${key}: ${problem}`);
    };
    for (const key of Object.keys(english)) {
      if (!texts[key]) report(key, "missing");
      else if (parts(texts[key]) !== parts(english[key])) report(key, "has other placeholders");
    }
    for (const key of Object.keys(texts)) if (!(key in english)) report(key, "not in English");
  }
}
console.log(problems ? `${problems} problems` : "All languages match.");
process.exitCode = problems ? 1 : 0;
