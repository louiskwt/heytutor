"""Traditional Chinese copy."""

from heytutor_core.choices import AREAS, EDUCATIONS, GENDERS, GRADES, LANGUAGES, MODES, SUBJECTS

# Choice labels match stored values. Every stored choice must appear here.
GRADE_LABELS = {value: value for value in GRADES}
EDUCATION_LABELS = {value: value for value in EDUCATIONS}
MODE_LABELS = {value: value for value in MODES}
AREA_LABELS = {value: value for value in AREAS}
SUBJECT_LABELS = {value: value for value in SUBJECTS}
LANGUAGE_LABELS = {value: value for value in LANGUAGES}
GENDER_LABELS = {value: value for value in GENDERS}

START_NEW = "歡迎使用 HeyTutor! 請選擇你的身份。"
START_BACK = "歡迎回來"
BANNED = "此帳戶已被停用。"
UNKNOWN_LINK = "找不到這個連結。"
NEED_CONTACT = (
    "配對成功後，對方會看到你的聯絡方式。"
    "請分享電話號碼，或直接輸入。香港號碼可輸入 8 位數字，其他地區請加上 + 和國家區號。"
)
CONTACT_SHARE_BUTTON = "分享電話號碼"
CONTACT_WRONG_USER = "請分享你自己的電話號碼。"
CONTACT_SAVED = "已儲存聯絡方式。"
ASK_WHATSAPP = "這個電話號碼是否可以使用 WhatsApp？"
ASK_WECHAT = "如有微信帳號，請輸入微信 ID；沒有請按「略過」。"
INVALID_PHONE = "請輸入有效電話號碼。香港號碼可直接輸入 8 位數字，其他地區請加上 + 和國家區號。"
CONTACT_CURRENT = "你目前的聯絡方式："
CONTACT_NONE = "尚未填寫"
CONTACT_CANCELLED = "已取消更新聯絡方式。"

ROLE_STUDENT = "我是學生／家長"
ROLE_TUTOR = "我是導師"
MENU_NEW_CASE = "刊登個案"
MENU_MY_CASES = "我的個案"
MENU_APPLICATIONS = "申請"
MENU_MATCHES = "配對紀錄"

ASK_SUBJECTS = "請選擇科目，可選多項，完成後按「完成」。"
ASK_SUBJECT_NOTE = "如有補充（例如英文卷），請直接輸入；沒有請按「略過」"
ASK_GRADE = "請選擇年級："
ASK_TEACH_MIN = "請選擇最低任教年級："
ASK_TEACH_MAX = "請選擇最高任教年級："
ASK_EDUCATION = "請選擇學歷"
ASK_GENDER = "請選擇性別："
ASK_FEE_MIN = "請輸入最低時薪（港幣整數）："
ASK_FEE_MAX = "請輸入最高時薪（港幣整數）："
ASK_MODE = "請選擇模式，可選多項，完成後按「完成」："
ASK_AREA = "請選擇地區，可選多項，完成後按「完成」："
ASK_DETAIL = "請輸入詳細地點，例如屋苑或商場。請勿輸入座數或單位。"
ASK_LESSONS = "請輸入每星期堂數："
ASK_MINUTES = "請輸入每堂分鐘，例如 90"
ASK_START = "最快幾多日內可以開始？請輸入日數，或按「略過」："
ASK_LANGUAGES = "請選擇授課語言，可選多項，完成後按「完成」："
ASK_NO_VIDEO = "是否不接受視像？"
ASK_FREE_TRIAL = "是否提供免費試堂？"
ASK_REMARKS = "其他備註（最多 200 字），或按「略過」。"
ASK_PREVIEW = "請確認以下內容："
INVALID_NUMBER = "請輸入有效數字。"
INVALID_TEXT = "輸入無效，請再試一次。"
FORM_CANCELLED = "已取消。"
CASE_PUBLISHED = "個案已刊登。"
CASE_UPDATED = "個案已更新。"
NO_CASES = "你尚未有個案。"
CASE_CLOSED = "個案已關閉。"
CASE_HIDDEN = "個案已隱藏。"
CASE_RESTORED = "個案已重新公開。"

MATCH_BUTTON = "配對"
ACCEPT_BUTTON = "接受"
DECLINE_BUTTON = "拒絕"
WITHDRAW_BUTTON = "撤回"
CONFIRM_BUTTON = "確認"
CANCEL_BUTTON = "取消"
BACK_BUTTON = "返回"
SKIP_BUTTON = "略過"
DONE_BUTTON = "完成"
YES_BUTTON = "是"
NO_BUTTON = "否"
STILL_ACTIVE_BUTTON = "仍然有效"
HIDE_BUTTON = "暫時隱藏"
RESTORE_BUTTON = "重新公開"
CLOSE_BUTTON = "關閉"
EDIT_BUTTON = "修改"

NEED_OWN_CASE = "請先刊登你的個案，然後再申請。"
CHOOSE_OWN_CASE = "請選擇要用來申請的個案。"
APPLY_SENT = "已送出申請，對方需在 12 小時內回覆。"
REVERSE_PENDING = "對方已向你提出申請，請先處理該申請。"
APPLICATION_NOTICE = "你收到一個新申請，請在 12 小時內接受或拒絕。"
APPLICATION_ACCEPTED = "申請已接受。以下是對方聯絡方式："
APPLICATION_DECLINED = "申請已被拒絕。"
APPLICATION_WITHDRAWN = "申請已撤回。"
APPLICATION_MISSED = "申請已超過 12 小時，將列為錯過。"
APPLICATION_MISSED_PREMIUM = "此申請已錯過。付費會員仍可接受。"
APPLICATION_MISSED_FREE = "此申請已錯過。升級付費會員後仍可接受。"
NO_APPLICATIONS = "目前沒有申請。"
NO_MATCHES = "目前沒有配對紀錄。"
CONTACT_TELEGRAM = "Telegram：@{handle}"
CONTACT_PHONE = "電話：{phone}"
CONTACT_PHONE_WHATSAPP = "電話：{phone}（WhatsApp ✅）"
CONTACT_WECHAT = "微信：{wechat}"

ERROR_GENERIC = "操作未能完成，請稍後再試。"
ERROR_CODES = {
    "banned": BANNED,
    "no_subjects": "請至少選擇一個科目。",
    "no_modes": "請至少選擇一個模式。",
    "no_areas": "請至少選擇一個地區。",
    "invalid_fee": "學費範圍無效。",
    "contact_in_text": "請勿在內容中留下電話、帳號或連結。",
    "remarks_too_long": "備註不可超過 200 字。",
    "not_owner": "你不能修改這個個案。",
    "case_not_editable": "這個個案目前不能修改。",
    "tutor_case_exists": "導師只可同時公開一個個案。",
    "own_case": "不能向自己的個案申請。",
    "same_kind": "只能向另一身份的個案申請。",
    "case_unavailable": "這個個案目前不能申請。",
    "cooldown": "請在上次申請 12 小時後再試。",
    "declined_before": "對方已拒絕，不能再次申請。",
    "already_pending": "你已有一個待回覆的申請。",
    "wrong_user": "你不能處理這個申請。",
    "not_acceptable": "這個申請已不能處理。",
    "premium_required": APPLICATION_MISSED_FREE,
    "admin_hidden": "此個案已被管理員隱藏。",
    "reason_required": "請提供原因。",
    "phone_required": "請提供電話號碼。",
    "invalid_phone": INVALID_PHONE,
    "wechat_required": "請輸入微信帳號，或按「略過」。",
    "wechat_too_long": "微信帳號不可超過 64 字。",
    "teach_grade_reversed": "任教年級範圍無效。",
}

ADMIN_ONLY = "此指令只限管理員。"
ADMIN_USAGE = "用法不正確。"
PREMIUM_GRANTED = "已為用戶延長付費會籍。"
CASE_TAKEN_DOWN = "個案已下架。"
USER_BANNED = "用戶已停用。"
HIDDEN_BY_ADMIN = "你的個案已被管理員隱藏。原因：{reason}"
REMOVED_BY_ADMIN = "你的個案已被管理員下架。原因：{reason}"

INACTIVITY_PROMPT = "你的個案 {number} 是否仍然有效？"
INACTIVITY_HIDDEN = "個案 {number} 因長時間未有活動而隱藏。你可隨時重新公開。"
INACTIVITY_REPORT = "閒置報告：將提示 {prompt} 個，將隱藏 {hide} 個。"

CLAIM_PROMPT = "請核對以下預填資料。確認後才會公開。"
CLAIM_USED = "這個連結已使用或已過期。"
CLAIM_DONE = "資料已確認並刊登。"

CARD_STUDENT_TITLE = "學生個案：{number}"
CARD_TUTOR_TITLE = "推薦導師檔案：{number}"
CARD_SUBJECTS = "科目：{value}"
CARD_GRADE = "年級：{value}"
CARD_TEACH = "任教年級：{value}"
CARD_EDUCATION = "學歷：{value}"
CARD_STUDENT_FEE = "學費：{value}"
CARD_TUTOR_FEE = "收費：{value}"
CARD_MODE = "模式：{value}"
CARD_AREA = "地點：{value}"
CARD_DETAIL = "詳細地點：{value}"
CARD_SCHEDULE = "堂數/時間：{value}"
CARD_REMARKS = "備註：{value}"
STATUS_MATCHED = "已配對"
STATUS_CLOSED = "已關閉"
STATUS_HIDDEN = "已隱藏"
STATUS_REMOVED = "已下架"

FEE_RANGE = "${minimum} - {maximum} /每小時"
FEE_SINGLE = "${amount} /每小時"
SCHEDULE = "每星期{lessons}堂 ｜{hours}每堂"
HOURS_WHOLE = "{hours}小時"
HOURS_FRACTION = "{hours}小時"
GRADE_RANGE = "{minimum}至{maximum}"
START_STUDENT = "期望最快上課時間:{days}天內"
START_TUTOR = "最快可以上堂時間:{days}天內"
LANGUAGE_ONE = "{language}授課"
LANGUAGE_TWO = "{first}及{second}授課"
LANGUAGE_MANY = "{head}及{last}授課"
NO_VIDEO = "不接受視像"
FREE_TRIAL = "免費試堂"
