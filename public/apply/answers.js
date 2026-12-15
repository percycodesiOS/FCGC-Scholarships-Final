'use strict';
// Keep saved progress compatible when presentation fields are consolidated.
// Also shared by the form (required areas, in page order) and the printed PDF (print copy).
(function(){
const text=value=>typeof value==='string'?value.trim():'';
const CHOICES=['employee','child','both','caddie'];
const BRANCHES={employee:['club_position','employment_start_date'],child:['club_parent_name','club_parent_start_date'],both:['club_position','employment_start_date','club_parent_name','club_parent_start_date'],caddie:['caddie_start_date']};
const BRANCH_FIELDS=['club_position','employment_start_date','club_parent_name','club_parent_start_date','caddie_start_date'];
const LIST_FIELDS=['high_school_activities','honors_awards','interests_hobbies','volunteer_activities','post_school_clubs','other_community_involvement','test_scores','work_jobs','post_school_work_jobs','siblings_names_and_ages'];
function normalize(answers){
 const data={...answers};
 const area=text(data.phone_area_code),phone=text(data.phone_number);
 if(area){
  const digits=phone.replace(/\D/g,''),areaDigits=area.replace(/\D/g,'');
  data.phone_number=areaDigits&&digits.length>=10&&digits.startsWith(areaDigits)?phone:[area,phone].filter(Boolean).join(' ');
 }
 if(typeof data.birth_date!=='string'){
  const day=text(data.birth_day),month=text(data.birth_month),year=text(data.birth_year);
  const part=(value,missing)=>value?(/^\d+$/.test(value)?value.padStart(2,'0'):value):missing;
  data.birth_date=day||month||year?`${part(month,'__')}/${part(day,'__')}/${year||'____'}`:'';
 }
 delete data.phone_area_code;
 delete data.birth_day;
 delete data.birth_month;
 delete data.birth_year;
 // Club relationship: December 9 drafts carry club_relationship; older drafts carry three checkboxes.
 // Only an unambiguous old selection becomes a choice. An ambiguous one stays unset and keeps its flags exactly as saved.
 if(CHOICES.includes(data.club_relationship)){
  data.relationship_employee=data.club_relationship==='employee'||data.club_relationship==='both';
  data.relationship_child_of_employee=data.club_relationship==='child'||data.club_relationship==='both';
  data.relationship_caddie=data.club_relationship==='caddie';
 }else{
  const employee=data.relationship_employee===true,child=data.relationship_child_of_employee===true,caddie=data.relationship_caddie===true;
  const choice=caddie?(employee||child?'':'caddie'):employee&&child?'both':employee?'employee':child?'child':'';
  if(choice)data.club_relationship=choice;
  else if(data.club_relationship!==undefined)data.club_relationship='';
 }
 return data;
}
const relationship=d=>text(d.club_relationship);
const TERM_FIELDS=[],AID_FIELDS=[];
for(let i=1;i<=6;i++)for(const key of ['school','gpa','major'])TERM_FIELDS.push(`term_${i}_${key}`);
for(let i=1;i<=5;i++)for(const key of ['name','institution','amount'])AID_FIELDS.push(`aid_${i}_${key}`);
const allEmpty=(d,fields)=>fields.every(name=>!text(d[name]));
const TERM_SCHOOLS=[1,2,3,4,5,6].map(i=>`term_${i}_school`);
// The three post-high-school questions under the term table are asked only of a student who has started college: one whose table names
// a school in at least one term. A stray GPA or major typed without a school does not bring them in.
const postHighSchool=d=>!allEmpty(d,TERM_SCHOOLS);
const A=(id,section,label,o={})=>{const fields=o.fields||[id],item={id,section,label,fields,printField:o.printField||fields[0],na:!!o.na,kind:o.kind||'text'};if(o.when)item.when=o.when;if(o.optional)item.optional=true;return item;};
// Areas in page order. Each needs an answer of its own unless it is optional: an optional area can be left blank, as on the printed form.
// na: the area offers "Doesn't apply to me" with a short explanation saved as na__<id>. Only work / jobs, volunteer activities,
// post high school work / jobs and confirmed grants offer it.
const AREAS=[
 A('applicant_name',1,'Name',{kind:'name'}),
 A('application_date',1,'Date'),
 A('home_address',1,'Home address'),
 A('home_city_state_zip',1,'City, state and ZIP',{kind:'multi',fields:['home_city','home_state','home_zip']}),
 A('email',1,'Email',{kind:'email'}),
 A('phone_number',1,'Phone number',{kind:'phone'}),
 A('age',1,'Age',{kind:'age'}),
 A('birth_date',1,'Birth date'),
 A('club_relationship',1,'Club relationship',{kind:'radio'}),
 A('club_position',1,'Your position at the Club',{when:d=>['employee','both'].includes(relationship(d))}),
 A('employment_start_date',1,'Your start date',{when:d=>['employee','both'].includes(relationship(d))}),
 A('club_parent_name',1,'Parent or guardian at the Club',{when:d=>['child','both'].includes(relationship(d))}),
 A('club_parent_start_date',1,'Their start date',{when:d=>['child','both'].includes(relationship(d))}),
 A('caddie_start_date',1,'Caddie start date',{when:d=>relationship(d)==='caddie'}),
 A('parent_guardian_names',2,'Parent or guardian names',{optional:true}),
 A('parent_guardian_address',2,'Parent or guardian address',{optional:true,kind:'multi',fields:['parent_guardian_street','parent_guardian_city','parent_guardian_state','parent_guardian_zip']}),
 A('mother',2,"Mother's employer and occupation",{optional:true,kind:'multi',fields:['mother_employer','mother_occupation']}),
 A('father',2,"Father's employer and occupation",{optional:true,kind:'multi',fields:['father_employer','father_occupation']}),
 A('siblings_names_and_ages',2,'Brothers and sisters',{optional:true,kind:'list'}),
 A('high_school',3,'High school'),
 A('high_school_gpa',3,'GPA'),
 A('high_school_graduation',3,'Graduation date'),
 A('high_school_activities',3,'High school activities',{kind:'list'}),
 A('honors_awards',3,'Honors / awards',{kind:'list'}),
 A('test_scores',3,'Test scores',{optional:true,kind:'tests'}),
 A('interests_hobbies',3,'Interests / hobbies',{kind:'list'}),
 A('work_jobs',3,'Work / jobs',{optional:true,kind:'jobs'}),
 A('volunteer_activities',3,'Volunteer activities',{optional:true,kind:'list'}),
 A('fall_2027_school',3,'School for fall'),
 A('course_of_study',3,'Course of study'),
 A('post_high_school_education',3,'Post high school education',{optional:true,kind:'terms',fields:TERM_FIELDS,printField:'term_1_school'}),
 A('post_school_clubs',3,'Post high school clubs',{kind:'list',when:postHighSchool}),
 A('other_community_involvement',3,'Other community involvement',{kind:'list',when:postHighSchool}),
 A('post_school_work_jobs',3,'Post high school work / jobs',{optional:true,kind:'jobs',when:postHighSchool}),
 A('costs',4,'Cost of attendance',{kind:'money',fields:['annual_tuition','annual_room_board','annual_miscellaneous']}),
 A('fafsa_submitted',4,'FAFSA question',{kind:'radio'}),
 A('student_aid_index',4,'Student Aid Index',{when:d=>d.fafsa_submitted==='Yes'}),
 A('no_fafsa_explanation',4,'FAFSA explanation',{when:d=>d.fafsa_submitted==='No'}),
 A('school_aid_applied',4,'School aid question',{kind:'radio'}),
 A('school_aid_explanation',4,'School aid explanation',{when:d=>d.school_aid_applied==='No'}),
 A('gift_aid',4,'Confirmed grants and scholarships',{optional:true,kind:'aid',fields:AID_FIELDS,printField:'aid_1_name'}),
 A('reference_name',5,'Reference name'),
 A('reference_relationship',5,'Reference relationship')
];
// Whether an area is answered without its "Doesn't apply to me" note (the same rules the form checks).
const amount=value=>{const n=Number(text(value).replace(/^\$/,'').replace(/,/g,''));return Number.isFinite(n)?n:0;};
function answered(area,d){
 switch(area.kind){
  case 'tests':{const st=d._structured_test_scores;if(st&&typeof st==='object')return !!(text(st.act)||text(st.sat)||Array.isArray(st.others)&&st.others.some(o=>o&&text(o.name)&&text(o.score)));return !!text(d.test_scores);}
  case 'jobs':{const rows=d[`_structured_${area.id}`];if(Array.isArray(rows))return rows.some(r=>r&&['employer','position','start','end'].every(key=>text(r[key])));return !!text(d[area.id]);}
  case 'terms':return !allEmpty(d,TERM_SCHOOLS);
  case 'aid':{for(let i=1;i<=5;i++)if(text(d[`aid_${i}_name`])&&text(d[`aid_${i}_institution`])&&amount(d[`aid_${i}_amount`])>0)return true;return false;}
  default:return !area.fields.some(name=>!text(d[name]));
 }
}
// A new object for printing: hidden relationship branches are blanked and "Doesn't apply to me" explanations are placed.
// Whenever an area counts as complete only because of its explanation, the explanation prints: in the print field when it is empty,
// otherwise in the area's first empty field (for example City beside a PO box street), otherwise on its own line after the answer.
// An explanation the student typed prints even while its question is not asked (post high school work / jobs before a term is listed).
function forPrint(data){
 const d=normalize(data&&typeof data==='object'?data:{});
 const keep=BRANCHES[relationship(d)];
 if(keep)for(const name of BRANCH_FIELDS)if(!keep.includes(name))d[name]='';
 const base={...d};
 for(const area of AREAS){
  if(!area.na)continue;
  const why=text(base[`na__${area.id}`]);
  if(!why||answered(area,base))continue;
  const note=`N/A: ${why}`,slot=[area.printField,...area.fields].find(name=>!text(base[name]));
  if(slot)d[slot]=note;else d[area.printField]=`${d[area.printField]}\n${note}`;
 }
 return d;
}
window.FCGCAnswers={normalize,forPrint,AREAS,LIST_FIELDS,BRANCHES};
})();
