# HostelMate AI — Firestore Security Specification (Hostel-Centric Upgrade)

## 1. Data Invariants
1. **Default Deny**: All unspecified paths under `/databases/{database}/documents` are denied.
2. **Approved Directory Gate**: `/hostelDirectory/{hostelId}` only permits public reads when `status == "approved"` and `isActive == true`.
3. **One-Time Student Hostel Selection**: A signed-in student with `hostelId == ""` may claim ONE approved & active hostel from `/hostelDirectory/{hostelId}` (`hostelId` and `status: "approved"`). Once assigned, a student cannot self-change `hostelId`, `role`, or `status`.
4. **Strict Hostel Data Separation**: Notices, complaints, maintenance requests, mess menus, community posts, and staff records under `/hostels/{hostelId}/*` are readable and writable ONLY by approved members/managers of that exact `hostelId` or Platform Administrators.
5. **Sensitive Safeguarding Isolation**: `/safeReports/{reportId}` (Bullying & Ragging, Harassment & Discrimination, Safety Threats, Staff Misconduct) is readable ONLY by the report author (`authorUid == request.auth.uid`), Platform Administrators, or explicitly authorized safeguarding personnel (`staff/{uid}.isSafeguardingAuthorized == true && staff/{uid}.status == "active"`). Regular hostel managers cannot inspect sensitive bullying/harassment reports.
6. **Manager Ownership**: Managers only read and mutate properties where `managerId == request.auth.uid` (or legacy `hostelId == hostelId`).
7. **Booking Anti-Double-Allocation**: Booking confirmations run inside a Firestore transaction checking `status == "pending"` and `availableBeds >= 1`.

## 2. Adversarial Payloads Blocked
1. **Cross-Hostel Notice/Community Snooping**: Approved student of Hostel A reads `/hostels/hostel-b/notices` or `/hostels/hostel-b/communityPosts` -> **DENIED**.
2. **Student Hostel Hopping**: Approved student already assigned to Hostel A updates `users/{uid}.hostelId` to Hostel B -> **DENIED**.
3. **Selecting Unapproved Hostel**: Student sets `users/{uid}.hostelId` to a `pending` or `suspended` property -> **DENIED**.
4. **Manager Snooping on Bullying/Harassment**: Regular manager without `isSafeguardingAuthorized == true` queries `/safeReports` -> **DENIED**.
5. **Complaint Author Spoofing**: Student submits complaint or message with someone else's `authorUid` -> **DENIED**.
6. **Student Notice/Mess Tampering**: Student creates/edits notices, mess menu, or staff roster -> **DENIED**.
7. **Admin Role Escalation**: User updates `users/{uid}.role` to `"admin"` -> **DENIED**.
8. **Shadow Field Injection**: Any write containing undeclared fields -> **DENIED** by `hasOnly` blueprint checks.
