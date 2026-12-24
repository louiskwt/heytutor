import { expect, test, type Page } from "@playwright/test";

const password = "password123";

async function latestConfirmLink(email: string) {
  for (let i = 0; i < 20; i += 1) {
    const inbox = await fetch("http://127.0.0.1:54324/api/v1/messages").then((r) => r.json());
    const messages = (inbox.messages ?? []) as Array<{ ID: string; To: Array<{ Address: string }> }>;
    const match = messages.find((item) => item.To?.some((to) => to.Address === email));
    if (match) {
      const detail = await fetch(`http://127.0.0.1:54324/api/v1/message/${match.ID}`).then((r) => r.json());
      const body = `${detail.HTML ?? ""} ${detail.Text ?? ""}`;
      const link = body.match(/https?:\/\/[^\s"'<>]+/)?.[0];
      if (link) return link.replaceAll("&amp;", "&");
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`No confirmation email for ${email}`);
}

async function signUp(page: Page, email: string) {
  await page.goto("/signup");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "註冊" }).click();
  await expect(page).toHaveURL(/\/check-email/);
  await expect(page.getByRole("heading", { name: "請查收電郵" })).toBeVisible();
  const link = await latestConfirmLink(email);
  await page.goto(link);
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "登入" }).click();
  await expect(page.getByRole("button", { name: "登出" })).toBeVisible();
  await expect(page).not.toHaveURL(/\/login/);
}

async function publishStudent(page: Page) {
  await page.goto("/publish/student");
  await page.locator("select").nth(0).selectOption("中四");
  await page.locator("select").nth(1).selectOption("女");
  await page.getByRole("button", { name: "下一步" }).click();
  await page.getByLabel("大概位置").fill("沙田第一城");
  await page.getByLabel("每星期堂數").fill("2");
  await page.getByLabel("每堂分鐘").fill("90");
  await page.getByRole("button", { name: "下一步" }).click();
  await page.getByLabel("最低時薪").fill("200");
  await page.getByLabel("最高時薪").fill("250");
  await page.getByLabel("自我介紹").fill("數學一直係弱項，尤其係函數同三角。希望導師可以耐心講解步驟。");
  await page.getByRole("button", { name: "下一步" }).click();
  await page.getByRole("button", { name: "確認刊登" }).click();
  await expect(page.getByRole("heading", { name: "已成功刊登" })).toBeVisible();
}

async function publishTutor(page: Page) {
  await page.goto("/publish/tutor");
  await page.getByLabel("姓名").fill("陳嘉怡");
  await page.locator("select").nth(0).selectOption("大學畢業生");
  await page.locator("select").nth(1).selectOption("女");
  await page.getByRole("button", { name: "英文" }).click();
  await page.locator("select").nth(2).selectOption("中一");
  await page.locator("select").nth(3).selectOption("中六");
  await page.getByRole("button", { name: "下一步" }).click();
  await page.getByLabel("大概位置").fill("可視像上課");
  await page.getByLabel("每星期堂數").fill("2");
  await page.getByLabel("每堂分鐘").fill("90");
  await page.getByRole("button", { name: "下一步" }).click();
  await page.getByLabel("最低時薪").fill("280");
  await page.getByLabel("最高時薪").fill("320");
  await page.getByLabel("自我介紹").fill("本人以循序漸進方式教學，會先找出學生卡關位置，再配以精簡筆記。");
  await page.getByRole("button", { name: "下一步" }).click();
  await page.getByRole("button", { name: "確認刊登" }).click();
  await expect(page.getByRole("heading", { name: "已成功刊登" })).toBeVisible();
}

test("signup, publish, match, and keep contact private", async ({ browser }) => {
  test.setTimeout(180_000);
  const stamp = Date.now();
  const studentEmail = `student-${stamp}@example.com`;
  const tutorEmail = `tutor-${stamp}@example.com`;
  const otherEmail = `other-${stamp}@example.com`;

  const student = await browser.newPage({ baseURL: "http://localhost:3000" });
  await signUp(student, studentEmail);
  await expect(student).not.toHaveURL(/\/login/);
  await student.goto("/me");
  await student.getByRole("button", { name: "修改" }).click();
  await student.getByLabel("電話號碼").fill("91234567");
  await student.getByRole("button", { name: "可用 WhatsApp" }).click();
  await student.getByRole("button", { name: "儲存" }).click();
  await expect(student.getByRole("button", { name: "修改" })).toBeVisible();
  await publishStudent(student);

  const tutor = await browser.newPage({ baseURL: "http://localhost:3000" });
  await signUp(tutor, tutorEmail);
  await expect(tutor).not.toHaveURL(/\/login/);
  await tutor.goto("/me");
  await tutor.getByRole("button", { name: "修改" }).click();
  await tutor.getByLabel("電話號碼").fill("62345678");
  await tutor.getByRole("button", { name: "可用 WhatsApp" }).click();
  await tutor.getByRole("button", { name: "儲存" }).click();
  await expect(tutor.getByRole("button", { name: "修改" })).toBeVisible();
  await publishTutor(tutor);

  await student.goto("/me");
  const studentNumber = (await student.getByText(/^S\d+/).first().textContent())?.split("·")[0]?.trim();
  if (!studentNumber) throw new Error("missing student listing number");
  await tutor.goto(`/cases/${studentNumber}`);
  await tutor.getByRole("button", { name: "配對" }).first().click();
  const matchDialog = tutor.locator("div.fixed.inset-0");
  await expect(matchDialog.getByRole("heading", { name: `向 ${studentNumber} 配對` })).toBeVisible();
  const pick = matchDialog.getByRole("button", { name: /^T\d+/ });
  if (await pick.count()) await pick.first().click();
  await matchDialog.getByRole("button", { name: "配對" }).click();
  await expect(tutor.getByText("已送出申請")).toBeVisible();

  await student.goto("/me/applications");
  await student.getByRole("button", { name: "接受" }).click();
  await student.getByRole("button", { name: "配對紀錄" }).click();
  await expect(student.getByText("+85262345678")).toBeVisible();

  const other = await browser.newPage({ baseURL: "http://localhost:3000" });
  await signUp(other, otherEmail);
  await expect(other).not.toHaveURL(/\/login/);
  await other.goto("/me/applications");
  await other.getByRole("button", { name: "配對紀錄" }).click();
  await expect(other.getByText("+85262345678")).toHaveCount(0);
  await expect(other.getByText("+85291234567")).toHaveCount(0);
});
