// The background worker: a separate process (docker compose service "worker") that runs this file.
// It has nothing to do yet.
//
// TODO(05): take welcome emails off the "welcome" queue and send them. Think about:
//   - the provider fails about 1 send in 20 with "try again later", and some addresses never work;
//   - the grader kills this worker in the middle of the test. A message it was sending comes back. Then what?
import { channel } from "./queue.ts";
import { sendWelcome, MailError } from "./mail.ts";

console.log("worker: nothing to do yet");
setInterval(() => {}, 1 << 30); // stay alive
