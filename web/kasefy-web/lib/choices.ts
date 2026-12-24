export const GRADES = [
  "小一",
  "小二",
  "小三",
  "小四",
  "小五",
  "小六",
  "中一",
  "中二",
  "中三",
  "中四",
  "中五",
  "中六",
  "大學",
] as const;

export const EDUCATIONS = [
  "中學畢業",
  "大學在讀",
  "大學畢業生",
  "碩士",
  "博士",
  "全職導師",
] as const;

export const MODES = [
  "上門 1 對 1",
  "私人小組補習班",
  "視像",
  "上門小組",
] as const;

export const AREAS = [
  "中西區",
  "灣仔",
  "東區",
  "南區",
  "油尖旺",
  "深水埗",
  "九龍城",
  "黃大仙",
  "觀塘",
  "葵青",
  "荃灣",
  "屯門",
  "元朗",
  "北區",
  "大埔",
  "沙田",
  "西貢",
  "離島",
] as const;

export const SUBJECTS = [
  "中文",
  "英文",
  "數學",
  "常識",
  "公民與社會發展",
  "物理",
  "化學",
  "生物",
  "經濟",
  "企會財",
  "地理",
  "歷史",
  "中史",
  "資訊及通訊科技",
  "普通話",
  "IELTS",
  "TOEFL",
  "SAT",
  "IGCSE/A-Level",
  "其他",
] as const;

export const LANGUAGES = ["粵語", "普通話", "英語"] as const;
export const GENDERS = ["男", "女"] as const;
export const WEEKDAYS = [
  "星期一",
  "星期二",
  "星期三",
  "星期四",
  "星期五",
  "星期六",
  "星期日",
] as const;

export type Grade = (typeof GRADES)[number];
export type Education = (typeof EDUCATIONS)[number];
export type Mode = (typeof MODES)[number];
export type Area = (typeof AREAS)[number];
export type Subject = (typeof SUBJECTS)[number];
export type Language = (typeof LANGUAGES)[number];
export type Gender = (typeof GENDERS)[number];
export type Weekday = (typeof WEEKDAYS)[number];