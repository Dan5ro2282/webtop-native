# WebTop API client

This client only reads the signed-in student's own data. It reuses the session already created by the normal WebTop login. It does not ask for a password.

Requests go to `https://webtopserver.smartschool.co.il`. The references authenticate with the `webToken` cookie. On Windows the host reads that cookie from the WebView cookie store, including an HttpOnly cookie, and sends it on the request. The page client uses `credentials: "include"` and does not set a `Cookie` header. A response with `status: false` is treated as a failed section.

The study year is the calendar year the school year ends in: from August onward it is the next year. In December 2026 that is 2027. A student account is identified from `InitDashboard` `data.childrens`, then `GetSettingsList`, then the login object in page storage. The encrypted `id`, `classCode`, and `classNum` are sent back on later calls. They are not written to the debug log.

## Endpoints used

| What | Method and path | Request | Response shape | Sources |
| --- | --- | --- | --- | --- |
| Session check | POST `/server/api/dashboard/CheckToken` | `{}` | `data: true` | ha-webtop, homework bot |
| Student list | POST `/server/api/dashboard/InitDashboard` | `{}` | `data.childrens[]` with `id`, `classCode`, `classNum`, `studyYear` | ha-webtop, lbelkin/smartschool-homework-bot |
| Dated week | POST `/server/api/PupilCard/GetPupilLessonsAndHomework` | `weekIndex`, `viewType`, `studyYear`, `studentID`, `classCode`, `moduleID: 11` | `[{date, dayIndex, hoursData:[{hour, hourName, scheduale:[{subject_name, teacherPrivateName, teacherLastName, room, homeWork}]}]}]` | ha-webtop, homework bot |
| Standing timetable | POST `/server/api/PupilCard/GetPupilScheduale` | same fields, `moduleID: 10` | `[{dayIndex, hoursData:[{hour, scheduale:[{subject, teacherLastName, teacherPrivateName, room}]}]}]` | ha-webtop, homework bot, WebTopAPI schema |
| Homework | POST `/server/api/dashboard/GetHomeWork` | `id`, `ClassCode`, `ClassNumber` | rows with `lesson` and `homeworkData` | ha-webtop |
| Inbox | POST `/server/api/messageBox/GetMessagesInbox` | `PageId`, `LabelId`, `HasRead`, `SearchQuery` | `messageId`, `subject`, `student_F_name`, `student_L_name`, `hasRead`, `sendingDate` | ha-webtop, WebTopAPI schema |
| One message | POST `/server/api/messageBox/GetMessagesInboxData` | `MessageId`, `FilterId`, `IsInBox` | `messageData.messageContent` | ha-webtop, WebTopAPI schema |
| Grades | POST `/server/api/PupilCard/GetPupilGrades` | pupil-card fields, `moduleID: 6` | `subject`, `grade`, `title`, `date` | ha-webtop, WebTopAPI schema |
| Attendance | POST `/server/api/PupilCard/GetPupilDiciplineEvents` | pupil-card fields, `moduleID: 4` | `eventType`, `eventDate`, `subjectName`, `remark` | ha-webtop, WebTopAPI schema |
| Exams and events | POST `/server/api/shotef/EventsTestsBoard` | `institutionCode`, `selectedDate`, `selectedView: 3`, `loadFilters`, `studyYear` | `exams`, `events`, `vactications` | ha-webtop |

Opening one message uses WebTop's own read call. That call can mark the message as read.

The debug log stores the endpoint, status code, nested key paths, and item counts. It does not store names, ids, or message text.

## Still unverified

These shapes come from the public clients above. They have not been checked against a live student login from this app. A school can turn a view off, and `EventsTestsBoard` is skipped when the login data has no institution code. `WeeklySchedualeForToday` is documented by ha-webtop but is not used for the beta schedule.
