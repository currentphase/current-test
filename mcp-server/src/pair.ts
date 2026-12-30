import { builtin, localIdentity } from "./oauth/owner.js";
import { GrantStore } from "./oauth/store.js";

process.umask(0o077);
if (!builtin()) throw new Error("Pairing requires built-in OAuth");
const identity = localIdentity();
const store = new GrantStore(identity);
try {
  if (process.argv[2] === "revoke-all") {
    store.revoke();
    console.log("Assistant sessions and pending codes revoked");
  } else if (process.argv.length === 2) {
    console.log("Enter this one-time code only on " + new URL(identity.resource).origin + " within 5 minutes");
    console.log(store.pair());
  } else throw new Error("Usage: node dist/pair.js [revoke-all]");
} finally {
  store.close();
}
