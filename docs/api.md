# WebTop API client

This client only reads the signed-in student's own data. It reuses the session already created by the normal WebTop login in the app. It does not ask for a password.

Requests go to `https://webtopserver.smartschool.co.il`. The references agree that the session is the `webToken` cookie. The app sends requests from the WebTop page with credentials included. If the session has expired, the beta view returns to the normal login page.

## Endpoints used

| What | Method and path | Main sources |
| --- | --- | --- |
| Session check | POST `/server/api/dashboard/CheckToken` | WebTopAPI facts, pywebtop cookie model |
| Student and class | POST `/server/api/PupilCard/GetSettingsList`, POST `/server/api/dashboard/InitDashboard` | cxt9/school-skill, pywebtop |
| Weekly schedule | POST `/server/api/PupilCard/GetPupilScheduale` | pywebtop, lbelkin/smartschool-homework-bot |
| Today's schedule fallback | POST `/server/api/dashboard/WeeklySchedualeForToday` | cxt9/school-skill |
| Homework | POST `/server/api/dashboard/GetHomeWork` | pywebtop, school-skill |
| Inbox | POST `/server/api/messageBox/GetMessagesInbox` | pywebtop, school-skill, WebTopAPI facts |
| One message | POST `/server/api/messageBox/GetMessagesInboxData` | school-skill, WebTopAPI facts |
| Notifications | POST `/server/api/Menu/GetPreviewUnreadNotifications`, POST `/server/api/Menu/GetMenuCounters` | pywebtop, WebTopAPI facts |
| Grades | POST `/server/api/PupilCard/GetPupilGrades`, fallback POST `/server/api/dashboard/GetGrades` | WebTopAPI facts, school-skill |
| Events and attendance | POST `/server/api/PupilCard/GetPupilDiciplineEvents` | pywebtop, school-skill |

Opening one message uses WebTop's own read call. The references say that call also marks the message as read.

The debug log stores only the endpoint name, status code, and response key names.
