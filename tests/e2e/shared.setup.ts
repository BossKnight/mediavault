import { test } from "@playwright/test";
import { SIGNED_IN_STATE, signIn } from "./account";
import { writeCameraVideo } from "./fake-camera";

// Sign-ins are limited to 10 in 15 minutes, so the scan and import tests share this one.
test("signs in once for the scan and import tests", async ({ page }) => {
  await signIn(page);
  await page.context().storageState({ path: SIGNED_IN_STATE });
});

test("draws what the camera will see", async () => {
  await writeCameraVideo();
});
