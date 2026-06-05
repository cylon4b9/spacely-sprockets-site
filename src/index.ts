export function greet(name: string): string {
  return `Hello from Sprocket, ${name}.`;
}

function main(): void {
  const who = process.argv[2] ?? "world";
  console.log(greet(who));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
