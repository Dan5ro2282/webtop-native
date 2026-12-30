import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = fs.readFileSync(path.join(root, "shared/api/client.js"), "utf8");
const calls = [];
const context = {
  window: {},
  document: { cookie: "" },
  localStorage: { getItem() { return ""; } },
  fetch: async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    const pathName = url.replace("https://webtopserver.smartschool.co.il", "");
    const fixtures = {
      "/server/api/dashboard/CheckToken": { status: true, data: true },
      "/server/api/PupilCard/GetSettingsList": { data: { currentStudyYear: 2026, schoolName: "Sample School", children: [{ id: "s1", firstName: "Test", lastName: "Student", classCode: 8, classNum: 2 }] } },
      "/server/api/dashboard/InitDashboard": { data: {} },
      "/server/api/messageBox/GetMessagesInbox": { data: [{ messageId: 7, subject: "Hello", student_F_name: "Ann", student_L_name: "Lee", hasRead: false, sendingDate: "today" }] },
      "/server/api/Menu/GetPreviewUnreadNotifications": { data: [] },
      "/server/api/Menu/GetMenuCounters": { data: { mail: 1 } },
      "/server/api/PupilCard/GetPupilScheduale": { data: [{ day: "Wed", lessons: [{ fromTime: "08:30", subjectName: "Math", roomName: "204" }] }] },
      "/server/api/dashboard/WeeklySchedualeForToday": { data: {} },
      "/server/api/dashboard/GetHomeWork": { data: [{ subjectName: "Algebra", homework: "Page 4" }] },
      "/server/api/PupilCard/GetPupilGrades": { data: [{ subjectName: "Math", grade: "90" }] },
      "/server/api/dashboard/GetGrades": { data: [] },
      "/server/api/PupilCard/GetPupilDiciplineEvents": { data: [{ eventName: "Late", eventDate: "Mon" }] }
    };
    return { status: 200, text: async () => JSON.stringify(fixtures[pathName] || { data: null }) };
  }
};
context.window = context;
context.window.top = context.window;
vm.createContext(context);
vm.runInContext(source, context);
const result = await context.window.__wtnApiLoad();
if (!result.ok) throw new Error("load failed");
if (result.student.firstName !== "Test") throw new Error("student");
if (result.schedule[0].subject !== "Math") throw new Error("schedule");
if (result.homework[0].subject !== "Algebra") throw new Error("homework");
if (result.messages[0].subject !== "Hello") throw new Error("messages");
if (result.grades[0].grade !== "90") throw new Error("grades");
if (result.events[0].title !== "Late") throw new Error("events");
if (!result.report.every((row) => Array.isArray(row.keys))) throw new Error("keys");
console.log("PASS", calls.length);
