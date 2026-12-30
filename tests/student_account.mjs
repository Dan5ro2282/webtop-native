import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const context = { window: {}, module: { exports: {} } };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root, "shared/api/parse.js"), "utf8"), context);
const parse = context.WtnParse;

const dashboard = { childrens: null, allowGetHomeWork: true };
if (parse.studentsFrom(dashboard).length !== 0) throw new Error("student dashboard should have no children");

const settings = {
  isParent: false,
  currentStudyYear: 2027,
  children: [{ id: "student-1", firstName: "Sample", lastName: "Pupil", classCode: 7, classNum: 1 }]
};
const students = parse.studentsFrom(settings);
if (students[0].id !== "student-1" || students[0].classCode !== 7) throw new Error("settings student");
if (students[0].classLabel !== "ז' 1") throw new Error("class label " + students[0].classLabel);

const basic = { institutionCode: 100200, class_code: 7, class_num: 1, private_name: "Sample", family_name: "Pupil" };
if (basic.institutionCode !== 100200) throw new Error("basic data");

const week = [{
  date: "2026-12-30",
  dayIndex: 4,
  hoursData: [{
    hour: 1,
    hourName: "08:00-08:45",
    scheduale: [{ subject_name: "History", teacher: "Teacher", homeWork: "Read &quot;chapter&quot;", homeworkDue: "2026-12-31" }]
  }]
}];
const homework = parse.homeworkFromLessons(week);
if (homework[0].text !== "Read \"chapter\"") throw new Error("homework text " + homework[0].text);

const changes = parse.changesEventsFrom({
  exams: [{ title: "History exam", date: "2027-01-05", textualType: "exam", rooms: "12" }],
  events: [],
  changes: [{ content: "Room change", date: "2026-12-30" }],
  allowToViewThis: true
});
if (changes[0].title !== "History exam" || changes[0].room !== "12") throw new Error("changes events");
if (!parse.okResult({ status: 200, json: { status: true, data: settings } })) throw new Error("ok result");
if (parse.okResult({ status: 200, json: { status: false, data: null } })) throw new Error("false status");
console.log("PASS");
