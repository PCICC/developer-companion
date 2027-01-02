-- Seed data for local development.
-- The schema itself is created via migrations/ — this file only inserts rows.

-- PCIC official roster. Signup eligibility (process_pcic_application) matches a
-- new member against these rows by email (primary) or exact full name.
-- Generated from "PCIC All Members (ID, Name, Email).xlsx".
insert into public.pcic_roster (id, full_name, email, department, academic_year) values
  ('pc/001', 'Abdenet Haile Fufa', 'abigiya264@gmail.com', 'IS', '3rd'),
  ('pc/002', 'Abigiya Esayas', 'abigiyae@pcic.tech', 'IS', '3rd'),
  ('pc/003', 'Bernabas Sisay', 'bernabassisaykefyalew@gmail.com', 'computer science', '3rd'),
  ('pc/004', 'Bezawit Asefa', 'bezawitassefa499@gmail.com', 'computer science', '4th'),
  ('pc/005', 'Cingten Girma', 'Singtengirma394@gmail.com', 'computer science', '3rd'),
  ('pc/006', 'Efeson Yonas', 'efesonyonas@gmail.vom', 'computer science', '3rd'),
  ('pc/007', 'Elshaday Ermias', 'Elshadayermyas4@gmail.com', null, null),
  ('pc/008', 'Eyerus Lebase', 'Eyeruslebase2021@gmail.com', null, null),
  ('pc/009', 'Fenet Bushura', 'fenetbushura1@gmail.com', null, null),
  ('pc/010', 'Firdos Abdurazak', 'firdosabdu993@gmail.com', null, null),
  ('pc/011', 'Hafsa Omer', 'sanaomer736@gmail.com', 'computer science', '3rd'),
  ('pc/012', 'Hana Ashebir', 'hannah.ashebir1924@gmail.com', 'computer science', '3rd'),
  ('pc/013', 'Hanna Tariku', 'hannatariku1996@gmail.com', null, null),
  ('pc/014', 'Heaven Solomon', 'heaven19solomon@gmail.com', 'computer science', '3rd'),
  ('pc/015', 'Hilina Getachew', 'hilinagetachew1997@gmail.com', null, null),
  ('pc/016', 'Maraki Belete', 'marakibelete5@gmail.com', 'computer science', '3rd'),
  ('pc/017', 'Medhanit Tefera', 'Medhantgosaye@gmail.com', 'computer science', '3rd'),
  ('pc/018', 'Mekdes Begashaw', 'Mekdesbe0@gmail.com', 'IT', '3rd'),
  ('pc/019', 'Meklit Mesfin', 'mekilit21@gmail.com', 'computer science', '3rd'),
  ('pc/020', 'Mesay Gadisa', 'mesaygadisa646@gmail.com', 'computer science', '3rd'),
  ('pc/021', 'Surafel Bahiru', 'surafelb@pcic.tech', 'computer science', '3rd'),
  ('pc/022', 'Yohanan Tarekegn', 'yohanant@pcic.tech', null, null),
  ('pc/023', 'Negede Abreham', null, null, null),
  ('pc/024', 'Wintana Gebrehiwot', 'wintannag@gmail.com', null, null),
  ('pc/025', 'Yodit Major Mekuria', 'myodit6@gmail.com', 'computer science', '3rd'),
  ('pc/026', 'Natnael Kabtamu', 'dnnatiman98@gmail.com', null, null),
  ('pc/027', 'Firdos Ahmed', 'firdosahmed677@gmail.com', null, null),
  ('pc/028', 'Abreham Geta', 'abrehamgeta21@gmail.com', 'computer science', '3rd'),
  ('pc/029', 'Oliti', 'olititariku01@gmail.com', null, null),
  ('pc/030', 'Fikir Teshome', 'teshomefikir1@gmail.com', null, null),
  ('pc/031', 'Ruth Taye', 'ruthtayeg@gmail.com', null, null),
  ('pc/032', 'Kaleab Mesfin', 'kaleabtgs@gmail.com', null, null),
  ('pc/033', 'Yared Yohannes', 'yaredjohnson09@gmail.com', null, null),
  ('pc/034', 'Betelhem Sibhat', 'betelhemsibhatdemelash@gmail.com', null, null),
  ('pc/035', 'Alazar Taffere', 'alazartaffere1998@gmail.com', null, null),
  ('pc/036', 'Kenean Yikberu', 'keneanyikberu@gmail.com', null, null),
  ('pc/037', 'Titayesti Eskindir', 'titayestieskindir@gmail.com', null, null),
  ('pc/038', 'Yobstina Asrat', 'yobstinaasrat15@gmail.com', null, null),
  ('pc/039', 'Danayt Alem', 'danaytalem2@gmail.com', null, null),
  ('pc/040', 'Dagim Genene', 'dagimgenene1@gmail.com', null, null),
  ('pc/041', 'Ephrem Feleke', 'felekeepherm@gmail.com', null, null),
  ('pc/042', 'Eyosias Tesfaye', 'iyosiastesfaye@gmail.com', null, null),
  ('pc/043', 'Ephrem Walelign Mitiku', 'ephremwalelign13@gmail.com', null, null),
  ('pc/044', 'Nabute Talew Deressa', 'talewnabute1@gmail.com', null, null),
  ('pc/045', 'Yordanos Nega', 'yordanosnega923@gmail.com', null, null),
  ('pc/046', 'Hafiz Mohammed', 'hm4407674@gmail.com', null, null),
  ('pc/047', 'Ruhama Bizuayehu', 'ruhama242424@gmail.com', null, null),
  ('pc/048', 'Kalkidan Demeke', 'kalkidand1621@gmail.com', null, null),
  ('pc/049', 'Ephrem Dawit Data', 'ephiremdata@gmail.com', null, null),
  ('pc/050', 'Beri Bekela', 'berimegersa5@gmail.com', null, null),
  ('pc/051', 'Miraj Mustefa', 'mmesi6249@gmail.com', null, null),
  ('pc/052', 'Sumeya Kamil Ebrahim', 'sumeyakamil080@gmail.com', null, null),
  ('pc/053', 'Meti Sultan Ali', 'metisultan71@gmail.com', null, null),
  ('pc/054', 'Lamrot Shewa', 'afomiya734@gmail.com', null, null),
  ('pc/055', 'Beimnet Tariku Haile', 'beimnettariku15@gmail.com', null, null),
  ('pc/056', 'Kalkidan Amsalu', 'kalkidan151921@gmail.com', null, null),
  ('pc/057', 'Meron Getachew Abebe', 'mgetachew233@gmail.com', null, null),
  ('pc/058', 'Henok Elias Tesema', 'henok.elias11@gmail.com', null, null),
  ('pc/059', 'Semira Hassen Haji', 'semu43tina@gmail.com', null, null),
  ('pc/060', 'Miskir Nebiat', 'miskirnebiat@gmail.com', null, null),
  ('pc/061', 'Tsion', 'tsiongetu2007@gmail.com', null, null),
  ('pc/062', 'Tiya Girma Ketema', 'tiyagirma42@gmail.com', null, null),
  ('pc/063', 'Simret Shelemo Seruka', 'simretshelemo1806@gmail.com', null, null),
  ('pc/064', 'Milki Yirgalem Teka', 'milki.yirgalem.teka1221@gmail.com', null, null),
  ('pc/065', 'Biruk Tesfaye', 'biruktesfaye536@gmail.com', null, null),
  ('pc/066', 'Bitsit Tesfaye', 'bitsittesfaye06@gmail.com', null, null),
  ('pc/067', 'Birhanu Mekonnin Negasa', 'birhanumekonnin31@gmail.com', null, null),
  ('pc/068', 'Abiy', 'tilahunabiy352@gmail.com', null, null),
  ('pc/069', 'Milena Abrham', 'abrhammilena@gmail.com', null, null),
  ('pc/070', 'Israel Tariku', 'israeltariku812@gmail.com', null, null),
  ('pc/071', 'Surafel Kebede', 'surakfh5@gmail.com', null, null),
  ('pc/072', 'Etsubdink Wolde', 'etsubawolde4@gmail.com', null, null),
  ('pc/073', 'Betelehem Tezazu', 'betelhemtezazu21@gmail.com', null, null),
  ('pc/074', 'Zebiba Kedir', 'zebibakedir667@gmail.com', null, null),
  ('pc/075', 'Lalise Yifat Midekso', 'laliseyifat@gmail.com', null, null),
  ('pc/076', 'Rakeb Ayalew', 'rakebabate18@gmail.com', null, null),
  ('pc/077', 'Dagim Abebe Mengesha', 'dagimation07@gmail.com', null, null),
  ('pc/078', 'Saron Berhanu', 'saronb326@gmail.com', null, null),
  ('pc/079', 'Yeabtsega Ayenew', 'yeabayenewtsega12@gmail.com', null, null),
  ('pc/080', 'Hanan Kedir', 'hanikedro@gmail.com', null, null),
  ('pc/081', 'Haymanot Ewawey', 'haymanotewawey@gmail.com', null, null),
  ('pc/082', 'Feven Sintayehu', 'sintayehufeven@gmail.com', null, null),
  ('pc/083', 'Dagim Solomon', 'dagimsolomon850@gmail.com', null, null),
  ('pc/084', 'Christian Mekbeb', 'chrisahimaaz17@gmail.com', null, null),
  ('pc/085', 'Hayat Abdrehman', 'chemical88252026@gmail.com', null, null),
  ('pc/086', 'Kena Rebira', 'kenarebi86@gmail.com', null, null),
  ('pc/087', 'Ayantu Edao', 'ayantuedao60@gmail.com', null, null),
  ('pc/088', 'Fenet Kumera', 'fenet7030@gmail.com', null, null),
  ('pc/089', 'Yafet Bertelomewos', 'bertelomewosyafet@gmail.com', null, null),
  ('pc/090', 'Yakob Tariku', 'jacobyakob246@gmail.com', null, null),
  ('pc/091', 'Bereket Genenne', 'bereketgenene066@gmail.com', null, null),
  ('pc/092', 'Anduamlak Solomon', 'anduamlaksolomon@gmail.com', null, null),
  ('pc/093', 'Ashenafi Teklay', 'teklay704@gmail.com', null, null),
  ('pc/094', 'Hayat Juhar', 'hayatju890@gmail.com', null, null),
  ('pc/095', 'Etsub Beza', 'etsub1011@gmail.com', null, null),
  ('pc/096', 'Habtamu Mulu', 'habtamumulu931@gmail.com', null, null),
  ('pc/097', 'Jinenus Dagetu', 'jinna2058@gmail.com', null, null),
  ('pc/098', 'Misgana Amerga', 'misganaamerga@gmail.com', null, null),
  ('pc/099', 'Natanim Zeleke', 'natanimzeleke34@gmail.com', null, null),
  ('pc/100', 'Mintesinot Adinew', 'mintesinotadinewabate@gmail.com', null, null),
  ('pc/101', 'Naol Kuma', 'naolkumamorka@gmail.com', null, null),
  ('pc/102', 'Birhanu Asmamaw', 'brshasmafikir@gmail.com', null, null),
  ('pc/103', 'Mesoud Worke', 'mesoudworke@gmail.com', null, null),
  ('pc/104', 'Yonas Mesfin', 'mesfinyonas@gmail.com', null, null),
  ('pc/105', 'Yohannes H/kiros', 'sayjohn17@gmail.com', null, null),
  ('pc/106', 'Yididiya Bezabhi', 'yididiyabezabhi7@gmail.com', null, null),
  ('pc/107', 'Luel Zelalem', 'luelzelalem8480@gmail.com', null, null),
  ('pc/108', 'Kalkidan Abebayehu', 'kalkidanabebayehu94@gmail.com', null, null),
  ('pc/109', 'Metadel Daniel', 'metadeldaniel13@gmail.com', null, null),
  ('pc/110', 'Etsubdink Amare', 'etsubdinkamare03@gmail.com', null, null),
  ('pc/111', 'Frehiwot Ewnetu', 'ewnetufre@gmail.com', null, null),
  ('pc/112', 'Kertina Abera Abomare', 'kertinaabomare@gmail.com', null, null),
  ('pc/113', 'Abdisa Birru', 'dev.abdibirru@gmail.com', null, null),
  ('pc/114', 'Ayfokir Semu', 'ayfoman55@gmail.com', null, null),
  ('pc/115', 'Eyosafit Abriham', 'eyuabrish@gmail.com', null, null),
  ('pc/116', 'Shura Tadese Tiki', 'shuraye99@gmail.com', null, null),
  ('pc/117', 'Etsubdink Gizaw', 'etsubdink380@gmail.com', null, null),
  ('pc/118', 'Etsubdink Getachew', 'etsubina95@gmail.com', null, null),
  ('pc/119', 'Meklit Asalfew', 'meklitesrael8@gmail.com', null, null),
  ('pc/120', 'Yebzaw Anbiko Ergano', 'yebzawanbiko@gmail.com', null, null),
  ('pc/121', 'Mohammed Fekhruddin', 'mohammedfekhruddin@gmail.com', null, null),
  ('pc/122', 'Hafiza Rahmeto Kiyar', 'hafiza.rahmetokiyar@gmail.com', null, null),
  ('pc/123', 'Kidus Shawel Girma', 'kidusanshawel@gmail.com', null, null),
  ('pc/124', 'Fenet Dejene', 'fenetdej99@gmail.com', null, null),
  ('pc/125', 'Eyerusalem Mulugeta', 'eyerusalem0929@gmail.com', null, null),
  ('pc/126', 'Meklit Tesfaye', 'meklittesfaye50@gmail.com', null, null),
  ('pc/127', 'Eyoel Feleke', 'efeleke14@gmail.com', null, null),
  ('pc/128', 'Tsion Tewelgn', 'tsiontewelgn@gmail.com', null, null),
  ('pc/129', 'Emnet Dawir', 'emnidave@gmail.com', null, null),
  ('pc/130', 'Bitsat Eyasu', 'bitsateyasu3@gmail.com', null, null),
  ('pc/131', 'Mintesnot Simon', 'mintesnotsimon127@gmail.com', null, null),
  ('pc/132', 'Meklit Mulugeta', 'meklitmulugeta424@gmail.com', null, null),
  ('pc/133', 'Bethelehem Eshetu', 'selame444@gmail.com', null, null),
  ('pc/134', 'Mahder Degefaw', 'mahder760@gmail.com', null, null),
  ('pc/135', 'Nardos Gebru', 'nardosgebru30@gmail.com', null, null),
  ('pc/136', 'Selah Shemsu', 'sahselah3@gmail.com', null, null),
  ('pc/137', 'Muluye Gedefaw', 'mule1629.m@gmail.com', null, null),
  ('pc/138', 'Dawit Solomon', 'dawit77solomon77@gmail.com', null, null),
  ('pc/139', 'Lidiya Shimelis Yusuf', 'lydiashimelis026@gmail.com', null, null),
  ('pc/140', 'Natnael Tadele', 'tadelenatnael57@gmail.com', null, null),
  ('pc/141', 'Ermiyas Abreham', 'eremlaptop7@gmail.com', null, null),
  ('pc/142', 'Beimnet Samuel Admke', 'beimnets39@gmail.com', null, null),
  ('pc/143', 'Miskir Gebeyaw', 'miskirg151@gmail.com', null, null),
  ('pc/144', 'Lidya Seyoum', 'lidyaseyoum07@gmail.com', null, null),
  ('pc/145', 'Anteneh Yimmam', 'antenehfish@gmail.com', 'Is', '3rd'),
  ('pc/146', 'biniyam fisseha', 'biniyamf.code@gmail.com', 'Is', '3rd'),
  ('pc/147', 'Genene', 'fitsumgenene7@gmail.com', null, null)
on conflict (id) do nothing;


-- Local development mentor logins. These shared credentials are for the local
-- Supabase database only; never use this block for a hosted environment.
-- Auth, member profile, and per-domain role rows are all upserted so the block
-- can be applied repeatedly during `supabase db reset`.
with mentor_seed(email, password, full_name, student_id, domain_slug) as (
  values
    ('mekdesbe0@gmail.com', '123Mekdes', 'Mekdes Begashaw', 'DEV-MENTOR-MEKDES', 'cyber_security'),
    ('kidusanshawel@gmail.com', '123Kidus', 'Kidus Shawel Girma', 'DEV-MENTOR-KIDUS', 'code_crafters'),
    ('bethelalemseged21@gmail.com', '123Bethel', 'Bethel Alemseged', 'DEV-MENTOR-BETHEL', 'data_science')
), auth_updates as (
  update auth.users u
  set encrypted_password = crypt(s.password, gen_salt('bf')),
      email_confirmed_at = coalesce(u.email_confirmed_at, now()),
      updated_at = now()
  from mentor_seed s
  where lower(u.email) = lower(s.email)
  returning u.id, u.email
), auth_inserts as (
  insert into auth.users (
    instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    is_sso_user, is_anonymous, created_at, updated_at
  )
  select
    '00000000-0000-0000-0000-000000000000'::uuid,
    'authenticated', 'authenticated', s.email,
    crypt(s.password, gen_salt('bf')),
    now(), '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', s.full_name),
    false, false, now(), now()
  from mentor_seed s
  where not exists (
    select 1 from auth.users u where lower(u.email) = lower(s.email)
  )
  returning id, email
), auth_rows as (
  select u.id, u.email
  from auth.users u
  join mentor_seed s on lower(s.email) = lower(u.email)
  where not exists (select 1 from auth_updates a where a.id = u.id)
  union all
  select id, email from auth_updates
  union all
  select id, email from auth_inserts
), member_rows as (
  insert into public.members (id, email, full_name, display_name, student_id, status)
  select a.id, s.email, s.full_name, s.full_name, s.student_id, 'active'
  from mentor_seed s
  join auth_rows a on a.email = s.email
  on conflict (id) do update set
    email = excluded.email,
    full_name = excluded.full_name,
    display_name = excluded.display_name,
    student_id = excluded.student_id,
    status = 'active'
  returning id, email
)
insert into public.member_domains (member_id, domain_id, role, is_primary)
select m.id, d.id, 'mentor', true
from member_rows m
join mentor_seed s on s.email = m.email
join public.domains d on d.slug = s.domain_slug
on conflict (member_id, domain_id) do update set
  role = 'mentor',
  is_primary = true;


-- A published multi-milestone example for the M2-7 progress view. Members can
-- enrol from /tracks; the first milestone will be available and the second
-- will name the first as its blocker until it is complete.
insert into public.tracks (
  id, domain_id, slug, title, summary, difficulty, estimated_weeks, status, published_at
)
select
  'e79f3810-7c70-4e12-9770-114c86c04470'::uuid,
  d.id,
  'm2-7-track-progress-demo',
  'Track Progress Demo',
  'A short published track for trying ordered milestone progress and lock reasons.',
  'beginner',
  2,
  'published',
  now()
from public.domains d
where d.slug = 'code_crafters'
on conflict do nothing;

insert into public.milestones (id, track_id, position, title, objectives, description, estimated_hours)
values
  (
    'c7181034-7518-4bf8-a72c-53e4a83bfa43'::uuid,
    'e79f3810-7c70-4e12-9770-114c86c04470'::uuid,
    1,
    'Milestone 1: Map the problem',
    array['Describe the user problem.', 'List the core requirements.'],
    'Turn a small project idea into a clear plan.',
    2
  ),
  (
    'd4a29fa7-340b-48ec-b810-dc550a844521'::uuid,
    'e79f3810-7c70-4e12-9770-114c86c04470'::uuid,
    2,
    'Milestone 2: Build the first version',
    array['Implement the core flow.', 'Check the result against the requirements.'],
    'Build a small working version from the approved plan.',
    4
  )
on conflict do nothing;
