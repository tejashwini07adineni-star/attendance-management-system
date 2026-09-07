import { AppDataSource } from '../config/database';
import { Faculty } from '../models/Faculty';
import { Subject } from '../models/Subject';
import { Section } from '../models/Section';
import { Classroom } from '../models/Classroom';
import { ClassSchedule, DayOfWeek } from '../models/ClassSchedule';

export async function ensureClassSchedules(): Promise<void> {
  const scheduleRepo = AppDataSource.getRepository(ClassSchedule);
  const existingCount = await scheduleRepo.count();
  if (existingCount > 0) {
    return;
  }

  console.log('Seeding class schedules (timetable)...');

  const facultyRepo = AppDataSource.getRepository(Faculty);
  const subjectRepo = AppDataSource.getRepository(Subject);
  const sectionRepo = AppDataSource.getRepository(Section);
  const classroomRepo = AppDataSource.getRepository(Classroom);

  // Get Faculty
  const f1 = await facultyRepo.findOne({ where: { employee_id: 'FAC001' } }); // Dr. Rajesh (HOD)
  const f2 = await facultyRepo.findOne({ where: { employee_id: 'FAC002' } }); // Prof. Anitha (faculty1)
  const f3 = await facultyRepo.findOne({ where: { employee_id: 'FAC003' } }); // Prof. Suresh (faculty2)
  const f4 = await facultyRepo.findOne({ where: { employee_id: 'FAC004' } }); // Prof. Priya (faculty3)
  const f5 = await facultyRepo.findOne({ where: { employee_id: 'FAC005' } }); // Prof. Venkat (faculty4)
  const f6 = await facultyRepo.findOne({ where: { employee_id: 'FAC006' } }); // Prof. Kavitha (faculty5)

  // Get Subjects
  const java = await subjectRepo.findOne({ where: { subject_code: 'CS301' } });
  const dbms = await subjectRepo.findOne({ where: { subject_code: 'CS302' } });
  const os = await subjectRepo.findOne({ where: { subject_code: 'CS303' } });
  const cn = await subjectRepo.findOne({ where: { subject_code: 'CS304' } });
  const de = await subjectRepo.findOne({ where: { subject_code: 'EC301' } });
  const sp = await subjectRepo.findOne({ where: { subject_code: 'EC302' } });

  // Get Sections
  const cseA = await sectionRepo.findOne({ where: { section_name: 'CSE-A' } });
  const cseB = await sectionRepo.findOne({ where: { section_name: 'CSE-B' } });
  const eceA = await sectionRepo.findOne({ where: { section_name: 'ECE-A' } });
  const eceB = await sectionRepo.findOne({ where: { section_name: 'ECE-B' } });

  // Get Classrooms
  const r101 = await classroomRepo.findOne({ where: { classroom_name: 'Room 101' } });
  const r102 = await classroomRepo.findOne({ where: { classroom_name: 'Room 102' } });
  const r201 = await classroomRepo.findOne({ where: { classroom_name: 'Room 201' } });
  const r204 = await classroomRepo.findOne({ where: { classroom_name: 'Room 204' } });

  if (!f1 || !f2 || !f3 || !f4 || !f5 || !f6 || !java || !dbms || !os || !cn || !de || !sp || !cseA || !cseB || !eceA || !eceB || !r101 || !r102 || !r201 || !r204) {
    console.warn('Could not seed schedules: prerequisite records missing.');
    return;
  }

  // Days to seed (Weekdays Monday-Friday)
  const days = [
    DayOfWeek.MONDAY,
    DayOfWeek.TUESDAY,
    DayOfWeek.WEDNESDAY,
    DayOfWeek.THURSDAY,
    DayOfWeek.FRIDAY,
  ];

  const schedules: ClassSchedule[] = [];

  for (const day of days) {
    // Period 1: 09:00–10:00
    // faculty1 (Prof. Anitha): Java for CSE-A in Room 101
    schedules.push(scheduleRepo.create({
      faculty_id: f2.id,
      subject_id: java.id,
      section_id: cseA.id,
      classroom_id: r101.id,
      day_of_week: day,
      start_time: '09:00',
      end_time: '10:00',
      period: 1,
    }));

    // faculty3 (Prof. Priya): DE for ECE-A in Room 201
    schedules.push(scheduleRepo.create({
      faculty_id: f4.id,
      subject_id: de.id,
      section_id: eceA.id,
      classroom_id: r201.id,
      day_of_week: day,
      start_time: '09:00',
      end_time: '10:00',
      period: 1,
    }));

    // Period 2: 10:00–11:00
    // faculty1 (Prof. Anitha): Java for CSE-B in Room 102
    schedules.push(scheduleRepo.create({
      faculty_id: f2.id,
      subject_id: java.id,
      section_id: cseB.id,
      classroom_id: r102.id,
      day_of_week: day,
      start_time: '10:00',
      end_time: '11:00',
      period: 2,
    }));

    // faculty3 (Prof. Priya): DE for ECE-B in Room 204
    schedules.push(scheduleRepo.create({
      faculty_id: f4.id,
      subject_id: de.id,
      section_id: eceB.id,
      classroom_id: r204.id,
      day_of_week: day,
      start_time: '10:00',
      end_time: '11:00',
      period: 2,
    }));

    // Period 3: 11:15–12:15
    // faculty2 (Prof. Suresh): DBMS for CSE-A in Room 101
    schedules.push(scheduleRepo.create({
      faculty_id: f3.id,
      subject_id: dbms.id,
      section_id: cseA.id,
      classroom_id: r101.id,
      day_of_week: day,
      start_time: '11:15',
      end_time: '12:15',
      period: 3,
    }));

    // faculty4 (Prof. Venkat): SP for ECE-A in Room 201
    schedules.push(scheduleRepo.create({
      faculty_id: f5.id,
      subject_id: sp.id,
      section_id: eceA.id,
      classroom_id: r201.id,
      day_of_week: day,
      start_time: '11:15',
      end_time: '12:15',
      period: 3,
    }));

    // Period 4: 12:15–13:15
    // faculty2 (Prof. Suresh): DBMS for CSE-B in Room 102
    schedules.push(scheduleRepo.create({
      faculty_id: f3.id,
      subject_id: dbms.id,
      section_id: cseB.id,
      classroom_id: r102.id,
      day_of_week: day,
      start_time: '12:15',
      end_time: '13:15',
      period: 4,
    }));

    // faculty4 (Prof. Venkat): SP for ECE-B in Room 204
    schedules.push(scheduleRepo.create({
      faculty_id: f5.id,
      subject_id: sp.id,
      section_id: eceB.id,
      classroom_id: r204.id,
      day_of_week: day,
      start_time: '12:15',
      end_time: '13:15',
      period: 4,
    }));

    // Period 5: 14:00–15:00
    // hod_cse (Dr. Rajesh): OS for CSE-A in Room 201
    schedules.push(scheduleRepo.create({
      faculty_id: f1.id,
      subject_id: os.id,
      section_id: cseA.id,
      classroom_id: r201.id,
      day_of_week: day,
      start_time: '14:00',
      end_time: '15:00',
      period: 5,
    }));

    // faculty5 (Prof. Kavitha): CN for CSE-B in Room 204
    schedules.push(scheduleRepo.create({
      faculty_id: f6.id,
      subject_id: cn.id,
      section_id: cseB.id,
      classroom_id: r204.id,
      day_of_week: day,
      start_time: '14:00',
      end_time: '15:00',
      period: 5,
    }));
  }

  await scheduleRepo.save(schedules);
  console.log(`✅ Seeded ${schedules.length} class schedule slots successfully.`);
}
