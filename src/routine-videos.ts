// Outside videos for the written routine moves, keyed by the move's key in routine-items.ts. Each link was
// matched to the move by its title and description; nobody has watched them through. A note says where a
// video differs from the move. Lessons use the videos in video-references.ts.
export type RoutineVideo = { url: string; title: string; source: string; note?: string };

export const routineVideos: Partial<Record<string, RoutineVideo>> = {
  'wrist-circles': { url: 'https://www.youtube.com/watch?v=wRSk1_C6yOM', title: 'Wrist Circles', source: 'Rehab My Patient' },
  'elbow-circles': { url: 'https://www.youtube.com/watch?v=Fh5M1cxrxQc', title: 'Arm Circles with Hands on Shoulders/ Shoulder Rolls with Elbow Circles.', source: 'Karishma Dhamija : Fitness & Travel' },
  'arm-circles': { url: 'https://www.youtube.com/watch?v=UVMEnIaY8aU', title: 'Arm Circles Exercise', source: 'Sworkit' },
  'opposite-arm-circles': { url: 'https://www.youtube.com/watch?v=T6H9lZn_w2k', title: 'How to do Arm Circles in Opposite Directions with Antranik (Part 1)', source: 'Antranik Kizirian' },
  'hip-circles': { url: 'https://www.youtube.com/watch?v=oU_oVMJL3-8', title: 'Standing Hip Circles', source: 'Dr. Ben Kim' },
  'standing-ankle-circles': { url: 'https://www.youtube.com/watch?v=yFIt9bU-74k', title: 'Standing Ankle Circles', source: 'TrainwithJasmine' },
  'kettlebell-swing': { url: 'https://www.youtube.com/watch?v=LBhaLLc153A', title: 'The Kettlebell Swing Technique Everyone Gets WRONG!', source: 'Squat University', note: 'The swing starts at about 2:03, after a towel drill.' },
  'deep-squat-hip-rotation': { url: 'https://www.youtube.com/watch?v=w6R9sszZrIw', title: 'Deep Squat Hold IR Knee Drops Tutorial', source: 'Jacobs Fitness' },
  'prying-squat-with-weight-shifts': { url: 'https://www.youtube.com/watch?v=6iXiWdpUZ9c', title: 'Deep Squat Pry | How to do it | FAR Training', source: 'FAR Training' },
  'plate-around-the-world': { url: 'https://www.youtube.com/watch?v=ymCcWUFUfng', title: 'How To Do Weight Plate Halo | Exercise Demo', source: 'OriGym' },
  'wrist-stretches-three-ways': { url: 'https://www.youtube.com/watch?v=hicrHdwTL9A', title: 'Top 3 Wrist Pain Relief Stretches', source: 'AskDoctorJo', note: 'Shows the first two stretches. The third one in the clip is a prayer stretch, not the thumb stretch.' },
  'cross-body-shoulder-stretch': { url: 'https://www.youtube.com/watch?v=aIq0fLi8iak', title: 'Shoulder Crossbody Stretch', source: 'React Physical Therapy' },
  'overhead-triceps-stretch': { url: 'https://www.youtube.com/watch?v=_IOHtPSYGbk', title: 'Tricep Stretch', source: 'React Physical Therapy' },
  'neck-stretches-in-four-directions': { url: 'https://www.youtube.com/watch?v=WjMwXDgdgwI', title: 'Sore and Stiff Neck Exercises', source: 'Fauquier ENT' },
  'low-lunge-hip-flexor-stretch': { url: 'https://www.youtube.com/watch?v=wvPm4GEtUd0', title: 'Tight Hip Flexors? Sink into a Runner’s Lunge | Sarah Beth Yoga', source: 'SarahBethYoga', note: 'Keeps the back knee lifted, with the hands on the floor and no pelvic tuck.' },
  'half-kneeling-ankle-stretch': { url: 'https://www.youtube.com/watch?v=Hm_Iu72bJJg', title: 'Half Kneeling Ankle Rocks - Ankle Mobility', source: '80/20 Endurance' },
  'world-s-greatest-stretch': { url: 'https://www.youtube.com/watch?v=-CiWQ2IvY34', title: 'The World’s Greatest Stretch (Mobility Exercise) by Squat University', source: 'Squat University' },
  'standing-forward-fold': { url: 'https://www.youtube.com/watch?v=goN4rWbQUn4', title: 'Standing Forward Fold - Stretch Hamstrings and Lower Back', source: 'Group HIIT' },
  'toes-in-hamstring-hinge': { url: 'https://www.youtube.com/watch?v=laowqbftoG4', title: 'Romanian Deadlift, Toes Turned Inward, Dumbbells', source: 'The Sustainable Training Method', note: 'Shows the same hinge holding dumbbells, with soft knees.' },
  'single-leg-airplane': { url: 'https://www.youtube.com/watch?v=orlH8p9llo4', title: 'The Hip Airplane Demo (+ beginner steps)', source: 'Coach Tyler Pultro' },
  'lying-leg-raise-knee-pull-and-cross-over': { url: 'https://www.youtube.com/watch?v=N1to4iJ-OWA', title: 'Lying Supine Twist', source: 'Lift with Lindz', note: 'Shows only the cross-over at the end, not the leg raise or knee pull.' },
  'figure-four-stretch': { url: 'https://www.youtube.com/watch?v=E6sqUHFt6Ng', title: 'Figure 4 (Piriformis) Stretch for Sciatica Pain', source: 'Vive Health' },
  'figure-four-hip-rotation': { url: 'https://www.youtube.com/watch?v=4Es2zdumDi4', title: 'REP Exercise Demo: Supine Figure-4 with Hip Internal Rotation Stretch', source: 'REP Physical Therapy & Performance' },
  'windshield-wipers-bent-knees': { url: 'https://www.youtube.com/watch?v=ErClHKS46x4', title: 'Windshield Wipers (with knees bent)', source: '3D Fitness' },
  'windshield-wipers-straight-legs': { url: 'https://www.youtube.com/watch?v=eRSG2f9PLfo', title: 'Straight Leg Windshield Wipers', source: 'UNBROKEN FITNESS SOLUTIONS', note: 'Takes the legs lower than the small way described here.' },
  'butterfly-stretch': { url: 'https://www.youtube.com/watch?v=MHwUChXNy-Y', title: 'How to Do a Butterfly Stretch: A Guide from Physical Therapists', source: 'Hinge Health' },
  '90-90-hip-switch': { url: 'https://www.youtube.com/watch?v=nhaEGRa_jwU', title: 'Hip Mobility | Seated 90/90 Hip Switch - Level 1 And Level 2', source: 'WOD BOD' },
  '90-90-hip-lift-off': { url: 'https://www.youtube.com/watch?v=hzrKM0e1ieI', title: 'Hip 90-90 Internal Rotation Lift-offs', source: 'Movement Headquarters Physical Therapy' },
  'kneeling-side-bend': { url: 'https://www.youtube.com/watch?v=7PmZaHrmz6w', title: 'Kneeling side stretch: back pain relief | Olivia Allnutt from Stretch Therapy', source: 'Kit Laughlin (Stretch Therapy)', note: 'Shows the side reach from kneeling. It may not sit back with the hips to one side.' },
  'reclined-hero-pose': { url: 'https://www.youtube.com/watch?v=2jpCaZ6vMRM', title: 'Reclined Hero Pose | Quad Stretch #yogaforbeginners', source: 'David William Pearce', note: 'May lean further back than the hands or forearms.' },
  'child-s-pose-to-cobra-flow': { url: 'https://www.youtube.com/watch?v=RnQmgpOzpkg', title: 'Child’s Pose to Cobra | Simple Spine Mobility Flow ', source: 'WAVE Physical Therapy + Pilates' },
  'wide-knee-hip-rocks': { url: 'https://www.youtube.com/watch?v=VTb2JPAvQ3Y', title: 'Wide knee child’s pose- rocking', source: 'Nicole Gunn', note: 'It may not show the hips moving forward over the knees.' },
};
