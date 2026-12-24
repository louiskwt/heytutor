# Kasefy Web

This NextJS project serves as the web client for Kasefy. Specifically, it serves as the frontend and web app for caselist, case page, applicatioin as tutor, publishing a case as student to find tutor, managing tutor and student profile.

## Getting Started

From `web/kasefy-web`, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

## Core Functionalities

1. Display exisitng cases looking for tuor or tutor profiles as the main landing page

2. Authenticated tutors or students can initiated a match request to the cases or profile shown on the landing page.

3. 2 Forms built using React-hook form with zod and schema validation for setting up a tutor profile or a case for recruiting tutor. (The form fields should reuse the exact same fields from telegram bot, but we should also add self-introduction for tutor and students for them to express their teaching style or current difficulties in learning and expectations)

4. Logged in tutor or student can view, manage or edit their profile and for editing the form can be reused from 3.

5. Each case should have a detailed page where users can visit to learn more about the case or tutor's profile.

6. In the main landing page, the case for student should display the following:
   - current grade / school year for the student (就讀班別) | sex
   - the subject(s) that needs tutoring
   - location
   - mode of teaching (online or in-person)
   - budget
   - a placeholder icon (students cannot upload profile pic)

7. In the main landing page, the case for tutor should display the following:
   - name of tutor | current status (大學生 / 大學畢業 / 全職導師 etc)
   - the subject(s) that he or she can tutor
   - mode of teaching (online or in-person)
   - budget
   - best results in public examination (if any)
   - tutor card have profile pic (if tutor upload it)

8. each case should be a card, and user can swipe to show the match button immediately, and clicking it will go to the case page

9. In the case page, we want put the profile pic (a placeholder for student), the self-intro and case details

10. Profile page should have a spot for tutor to upload profile picture, disply their intro, and details. Also it should have a preview of how their infor would look like in the case page and as the main landing card.

11. There should be a search bar in the main page where tutors or students can search for cases by case id or profile id or subjects and key words

## General design requirements

It should be mobile first and highly responsive. We should add micro interaction and animation as long as it adds life to the web app but doesn't cost performance. It should be SEO friendly.
