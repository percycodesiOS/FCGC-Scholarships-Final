'use strict';
async function startApplication(config){
window.applicationConfig=config;
const year=config.year,academicYear=`${year}-${Number(year)+1}`;
let coverAcknowledged=false;
const coverVersion=config.coverLetterVersion||`${year}:f470917571b9a467`;
const coverCheck=document.getElementById('coverLetterAcknowledgment'),eligCheck=document.getElementById('eligibilityAcknowledgment'),beginButton=document.getElementById('beginApplication');
const coverScrollbox=document.getElementById('coverScrollbox'),coverReaderShell=document.getElementById('coverReaderShell'),coverReadProgress=document.getElementById('coverReadProgress'),coverScrollWarning=document.getElementById('coverScrollWarning'),ackBlock=document.getElementById('acknowledgmentsBlock'),coverPrintBar=document.getElementById('coverPrintBar');
const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
if(Array.isArray(config.eligibility)&&config.eligibility.length){
 const eligList=document.getElementById('coverEligibilityList');
 if(eligList)eligList.innerHTML=config.eligibility.map(item=>`<li>${escapeHtml(String(item).replaceAll('{year}',year))}</li>`).join('');
}
let letterScrolledToEnd=!coverScrollbox;
function unlockAcknowledgments(){
 if(letterScrolledToEnd)return;
 letterScrolledToEnd=true;
 coverCheck.disabled=false;
 if(eligCheck)eligCheck.disabled=false;
 if(ackBlock)ackBlock.classList.remove('ack-locked');
 if(coverScrollWarning)coverScrollWarning.hidden=true;
 if(coverReaderShell)coverReaderShell.classList.remove('needs-scroll');
 if(coverReadProgress){
  coverReadProgress.textContent='✓ Both pages reviewed. Check both boxes below to continue.';
  coverReadProgress.parentElement?.classList.add('read-complete');
 }
 if(coverPrintBar)coverPrintBar.hidden=false;
 updateBeginEnabled();
}
function checkCoverScroll(){
 if(!coverScrollbox||letterScrolledToEnd)return;
 const maxScroll=coverScrollbox.scrollHeight-coverScrollbox.clientHeight;
 if(maxScroll>80&&coverScrollbox.scrollTop>=maxScroll-48)unlockAcknowledgments();
}
function warnMustScroll(){
 if(letterScrolledToEnd)return;
 if(coverScrollWarning)coverScrollWarning.hidden=false;
 if(coverReaderShell){
  coverReaderShell.classList.add('needs-scroll');
  coverReaderShell.scrollIntoView({behavior:'smooth',block:'center'});
 }
}
if(coverScrollbox){
 coverScrollbox.addEventListener('scroll',checkCoverScroll,{passive:true});
 const endSentinel=document.getElementById('coverScrollEnd');
 if(endSentinel&&'IntersectionObserver'in window){
  const obs=new IntersectionObserver(entries=>{
   if(entries.some(e=>e.isIntersecting)&&coverScrollbox.scrollTop>40)unlockAcknowledgments();
  },{root:coverScrollbox,threshold:0.5});
  obs.observe(endSentinel);
 }
}
if(ackBlock){
 ackBlock.addEventListener('click',e=>{
  if(!letterScrolledToEnd){e.preventDefault();warnMustScroll();}
 });
}
function updateBeginEnabled(){
 const ready=letterScrolledToEnd&&coverCheck.checked&&(!eligCheck||eligCheck.checked);
 beginButton.disabled=!ready;
 const ackHint=document.getElementById('ackHint');
 if(ackHint){
  if(!letterScrolledToEnd)ackHint.textContent='Scroll to the bottom of the cover letter above to unlock the acknowledgment checkboxes.';
  else if(!ready)ackHint.textContent='Check both boxes above to unlock the application.';
  else ackHint.textContent='Ready. Click Continue to the application above.';
 }
}
function requireCover(){if(!letterScrolledToEnd||!coverAcknowledged||!coverCheck.checked||(eligCheck&&!eligCheck.checked))throw new Error('Read and scroll through the cover letter, then acknowledge both boxes before continuing.');}
coverCheck.onchange=updateBeginEnabled;
if(eligCheck)eligCheck.onchange=updateBeginEnabled;
beginButton.onclick=()=>{if(!letterScrolledToEnd){warnMustScroll();return;}if(!coverCheck.checked||(eligCheck&&!eligCheck.checked))return;coverAcknowledged=true;document.getElementById('coverLetterGate').hidden=true;document.getElementById('applicationWorkflow').hidden=false;window.scrollTo({top:0,behavior:'auto'});const startHeading=document.getElementById('workflowStartHeading');if(startHeading){startHeading.focus({preventScroll:true});startHeading.scrollIntoView({block:'start',behavior:'auto'});}};
const reviewCoverBtn=document.getElementById('reviewCover');if(reviewCoverBtn)reviewCoverBtn.onclick=()=>{coverAcknowledged=false;coverCheck.checked=false;if(eligCheck)eligCheck.checked=false;if(coverScrollbox){letterScrolledToEnd=false;coverCheck.disabled=true;if(eligCheck)eligCheck.disabled=true;if(ackBlock)ackBlock.classList.add('ack-locked');if(coverScrollWarning)coverScrollWarning.hidden=true;if(coverReadProgress){coverReadProgress.textContent="Please carefully read pages one and two of the Foundation's cover letter. Once you reach the end of page two, the acknowledgment box will unlock to allow you to continue with the application.";coverReadProgress.parentElement?.classList.remove('read-complete');}if(coverPrintBar)coverPrintBar.hidden=true;coverScrollbox.scrollTop=0;}updateBeginEnabled();document.getElementById('applicationWorkflow').hidden=true;document.getElementById('coverLetterGate').hidden=false;document.getElementById('coverLetterTitle').scrollIntoView({block:'start'});};

const F=(name,label,type='text',full=false,hint='',extra={})=>({name,label,type,full,hint,...extra});
const BULLET_EXAMPLES={
  siblings_names_and_ages:['Sibling 1 name and age','Sibling 2 name and age'],
 high_school_activities:['e.g., Varsity Golf (Grades 10-12)','e.g., Marching Band','e.g., Student Council'],
 honors_awards:['e.g., National Honor Society','e.g., High Honor Roll (4 years)','e.g., AP Scholar'],
 interests_hobbies:['e.g., Golf and hiking','e.g., Piano / music','e.g., Robotics / coding'],
 volunteer_activities:['e.g., Youth golf clinic volunteer','e.g., Local food pantry','e.g., Community park cleanup'],
 post_school_clubs:['e.g., Club Golf Team','e.g., Campus Symphony','e.g., Engineering Society'],
 other_community_involvement:['e.g., Habitat for Humanity','e.g., Peer tutoring','e.g., Campus food drive']
};
const JOB_EXAMPLES={
 work_jobs:[
  {employer:'e.g., Fox Chapel Golf Club',position:'e.g., Server'},
  {employer:'Employer name',position:'Position held'}
 ],
 post_school_work_jobs:[
  {employer:'e.g., Fox Chapel Golf Club',position:'e.g., Grounds / Pro Shop'},
  {employer:'Employer name',position:'Position held'}
 ]
};
const groups=[
 {id:'applicant',title:'Applicant information',number:'1',note:'I hereby apply for a Fox Chapel Golf Club Scholarship Foundation scholarship.',fields:[F('applicant_name','Full name (first and last)'),F('application_date','Date','text',false,'MM/DD/YYYY'),F('home_address','Home address','text',true),{type:'address_row',prefix:'home'},F('email','Email','email'),F('phone_number','Phone number (including area code)','tel',false,'(412) 555-1234'),F('age','Age'),F('birth_date','Birth date','text',false,'MM/DD/YYYY'),F('relationship','Relationship to Fox Chapel Golf Club','relationship',true)]},
 {id:'family',title:'Family information',number:'2',fields:[F('parent_guardian_names','Name of parent(s) / guardian(s)','text',true),F('parent_guardian_street','Street address','text',true),{type:'address_row',prefix:'parent_guardian'},{type:'parent_row',role:'mother',label:'Mother'},{type:'parent_row',role:'father',label:'Father'},F('siblings_names_and_ages','Names and ages of brothers and sisters','bullets',true)]},
 {id:'education',title:'Education',number:'3',fields:[F('high_school','High school','text',true),F('high_school_gpa','GPA','text',false,'Format: 0.00 (e.g., 3.85)'),F('high_school_graduation','Graduation date','text',false,'MM/DD/YYYY'),F('high_school_activities','High school activities (athletics, clubs, music, arts, etc.)','bullets',true),F('honors_awards','Honors / awards','bullets',true),F('test_scores','Test and score (ACT, SAT, other)','tests',true),F('interests_hobbies','Interests / hobbies','bullets',true),F('work_jobs','Work / jobs','jobs',true),F('volunteer_activities','Volunteer activities / community involvement','bullets',true),F('fall_2027_school',`Qualified school / college for Fall ${year} you plan to attend`,'text',true),F('course_of_study','Course of study / program you wish to pursue','text',true),F('terms','Post High School Education','terms',true),F('post_school_clubs','Post high school: clubs, activities, music, arts, etc.','bullets',true),F('other_community_involvement','Post high school: other community / school involvement','bullets',true),F('post_school_work_jobs','Post high school: work / jobs','jobs',true)]}
];
const labels={};
function bulletRowHtml(name,idx,placeholder='',removable=false){
 const ph=placeholder||'Add another item';
 return `<div class="bullet-row"><span class="bullet-dot" aria-hidden="true">•</span><input type="text" maxlength="160" placeholder="${escapeHtml(ph)}" aria-label="${escapeHtml(labels[name]||name)} item ${idx+1}" data-bullet-input="${name}">${removable?'<button type="button" class="remove-row-btn" data-remove-row aria-label="Remove line" title="Remove line">×</button>':''}</div>`;
}
function otherTestRowHtml(idx,removable=false){
 const namePh=idx===0?'Other test (e.g., AP Calculus, CLT)':'Other test name';
 const scorePh=idx===0?'Score (e.g., 5)':'Score';
 return `<div class="test-row test-other-row" data-test-other><input type="text" maxlength="80" placeholder="${escapeHtml(namePh)}" aria-label="Other test ${idx+1} name" data-test-other-name><input type="text" maxlength="20" placeholder="${escapeHtml(scorePh)}" aria-label="Other test ${idx+1} score" data-test-other-score>${removable?'<button type="button" class="remove-row-btn" data-remove-row aria-label="Remove test" title="Remove test">×</button>':''}</div>`;
}
function jobRowHtml(name,idx,example={},removable=false){
 const empPh=example.employer||'Employer name',posPh=example.position||'Position held';
 return `<div class="job-row" data-job-row><input type="text" maxlength="80" placeholder="${escapeHtml(empPh)}" aria-label="${escapeHtml(labels[name]||name)} ${idx+1} employer" data-job-field="employer"><input type="text" maxlength="80" placeholder="${escapeHtml(posPh)}" aria-label="${escapeHtml(labels[name]||name)} ${idx+1} position" data-job-field="position"><input type="text" inputmode="numeric" maxlength="20" placeholder="MM/DD/YYYY" aria-label="${escapeHtml(labels[name]||name)} ${idx+1} start date" data-job-field="start" data-format="date"><input type="text" maxlength="20" placeholder="MM/DD/YYYY or Present" aria-label="${escapeHtml(labels[name]||name)} ${idx+1} end date" data-job-field="end" data-format="date-or-present">${removable?'<button type="button" class="remove-row-btn" data-remove-row aria-label="Remove job" title="Remove job">×</button>':''}</div>`;
}
function input(f){
 if(f.type==='address_row'){
  const p=f.prefix;
  labels[`${p}_city`]='City';labels[`${p}_state`]='State';labels[`${p}_zip`]='ZIP code';
  return `<div class="address-row"><div class="field"><label for="${p}_city">City</label><input id="${p}_city" name="${p}_city" type="text" maxlength="240" autocomplete="address-level2"></div><div class="field"><label for="${p}_state">State</label><input id="${p}_state" name="${p}_state" type="text" maxlength="2" autocomplete="address-level1" autocapitalize="characters"></div><div class="field"><label for="${p}_zip">ZIP code</label><input id="${p}_zip" name="${p}_zip" type="text" inputmode="numeric" maxlength="10" autocomplete="postal-code"></div></div>`;
 }
 if(f.type==='parent_row'){
  const r=f.role,lbl=f.label;
  labels[`${r}_employer`]=`${lbl}: employer`;labels[`${r}_occupation`]=`${lbl}: occupation`;
  return `<div class="parent-row"><div class="parent-row-label">${escapeHtml(lbl)}</div><div class="field"><label for="${r}_employer">Employer</label><input id="${r}_employer" name="${r}_employer" type="text" maxlength="240"></div><div class="field"><label for="${r}_occupation">Occupation</label><input id="${r}_occupation" name="${r}_occupation" type="text" maxlength="240"></div></div>`;
 }
 labels[f.name]=f.label;
 if(f.type==='relationship'){
   const choices=[['employee','Employee'],['child','Child of an employee'],['both','Employee and child of an employee'],['caddie','Caddie']];
   const field=(name,label)=>input(F(name,label));
   return `<fieldset id="clubRelationship" class="full">
     <legend>${f.label}</legend>
     <div class="choices">${choices.map(([value,label])=>`<label><input type="radio" name="club_relationship" value="${value}">${label}</label>`).join('')}</div>
     <p class="hint">Caddies apply as independent contractors.</p>
     <div class="grid relationship-fields" data-relation="employee" hidden>${field('club_position','Position held at Fox Chapel Golf Club')}${field('employment_start_date','Employment start date')}</div>
     <div class="grid relationship-fields" data-relation="child" hidden>${field('club_parent_name','Name of parent or guardian employed by the Club')}${field('club_parent_start_date','Parent or guardian employment start date')}</div>
     <div class="grid relationship-fields" data-relation="caddie" hidden>${field('caddie_start_date','Caddie start date')}</div>
   </fieldset>`;
  }
 if(f.type==='bullets'){
  const ex=BULLET_EXAMPLES[f.name]||['Item 1','Item 2','Item 3'];
  return `<fieldset class="full structured-group" data-bullets="${f.name}"><legend>${escapeHtml(f.label)}</legend><div class="bullet-list" data-bullet-list="${f.name}">${ex.map((ph,i)=>bulletRowHtml(f.name,i,ph,false)).join('')}</div><button type="button" class="add-row-link" data-add-bullet="${f.name}">${f.name==='siblings_names_and_ages'?'Add another sibling':'+ Add another line'}</button></fieldset>`;
 }
 if(f.type==='tests'){
  return `<fieldset class="full structured-group" data-tests="${f.name}"><legend>${escapeHtml(f.label)}</legend><div class="test-list" data-test-list="${f.name}"><div class="test-row test-head" aria-hidden="true"><span>Test</span><span>Score</span></div><div class="test-row" data-test-fixed="ACT"><span class="test-fixed-label">ACT</span><input type="text" inputmode="numeric" maxlength="12" placeholder="Composite score (e.g., 31)" aria-label="ACT score" data-test-score="ACT"></div><div class="test-row" data-test-fixed="SAT"><span class="test-fixed-label">SAT</span><input type="text" inputmode="numeric" maxlength="12" placeholder="Total score (e.g., 1380)" aria-label="SAT score" data-test-score="SAT"></div>${otherTestRowHtml(0,false)}</div><button type="button" class="add-row-link" data-add-test="${f.name}">+ Add another test</button></fieldset>`;
 }
 if(f.type==='jobs'){
  const ex=JOB_EXAMPLES[f.name]||[{},{}];
  return `<fieldset class="full structured-group" data-jobs="${f.name}"><legend>${escapeHtml(f.label)}</legend><div class="job-list" data-job-list="${f.name}"><div class="job-row job-head" aria-hidden="true"><span>Employer</span><span>Position</span><span>Start date</span><span>End date</span></div>${ex.map((rowEx,i)=>jobRowHtml(f.name,i,rowEx,false)).join('')}</div><button type="button" class="add-row-link" data-add-job="${f.name}">+ Add another job</button></fieldset>`;
 }
 if(f.type==='terms')return `<div class="full"><h3>Post High School Education</h3><div class="terms"><div class="term-row term-head" aria-hidden="true"><span>Education</span><span>School</span><span>GPA (by semester or term)</span><span>Major / interest</span></div>${Array.from({length:6},(_,i)=>`<div class="term-row"><strong>${i+1}</strong>${[['school','School','maxlength="240"'],['gpa','GPA (by semester or term)','inputmode="decimal" maxlength="5" placeholder="0.00" data-format="gpa"'],['major','Major / interest','maxlength="240"']].map(([key,label,attrs])=>`<label><span class="sr-only">Education ${i+1}: ${label}</span><input name="term_${i+1}_${key}" id="term_${i+1}_${key}" ${attrs} aria-label="Education ${i+1}: ${label}"></label>`).join('')}</div>`).join('')}</div></div>`;
 const long=['long','textarea'].includes(f.type);
 const limit=({applicant_name:160,phone_number:40,application_date:20,birth_date:20,employment_start_date:20,high_school_graduation:20,high_school_gpa:5,home_state:2,parent_guardian_state:2,home_zip:10,parent_guardian_zip:10,age:3})[f.name]||240;
 const isDateField=['application_date','birth_date','employment_start_date','club_parent_start_date','caddie_start_date','high_school_graduation'].includes(f.name);
 const isGpaField=f.name==='high_school_gpa';
 const extraAttrs=f.name==='email'?' autocomplete="email" autocorrect="off" autocapitalize="none" spellcheck="false"':f.name==='phone_number'?' autocomplete="tel" inputmode="tel" placeholder="(412) 555-1234" data-format="phone"':f.name==='applicant_name'?' autocomplete="name"':f.name==='age'?' inputmode="numeric"':isDateField?' inputmode="numeric" placeholder="MM/DD/YYYY" data-format="date"':isGpaField?' inputmode="decimal" placeholder="0.00" data-format="gpa"':'';
 return `<div class="field ${f.full?'full':''}"><label for="${f.name}">${escapeHtml(f.label)}</label>${long?`<textarea id="${f.name}" name="${f.name}" rows="3" maxlength="8000"></textarea>`:`<input id="${f.name}" name="${f.name}" type="${f.type}" maxlength="${limit}"${extraAttrs}>`}${f.hint?`<p class="hint">${f.hint}</p>`:''}</div>`;
}
function yesNo(name,label){return `<fieldset class="full"><legend>${label}</legend><div class="choices"><label><input type="radio" name="${name}" value="Yes">Yes</label><label><input type="radio" name="${name}" value="No">No</label></div></fieldset>`;}
const moneyNames=['annual_tuition','annual_room_board','annual_miscellaneous',...Array.from({length:5},(_,i)=>`aid_${i+1}_amount`)];
const costItems=[
 {name:'annual_tuition',label:'Tuition and Mandatory Fees',sub:'Billable institutional tuition and required fees'},
 {name:'annual_room_board',label:'Food and Housing',sub:'On-campus housing and meal plan, or off-campus living allowance'},
 {name:'annual_miscellaneous',label:'Books, Course Materials, Supplies & Transportation',sub:'Non-billable academic materials, technology, and personal allowances'}
];
const costLabels=costItems.map(c=>c.label);
const moneyInput=(n,label)=>`<input id="${n}" name="${n}" type="text" inputmode="decimal" maxlength="17" placeholder="0.00" aria-label="${escapeHtml(label)} in dollars" data-money>`;
const form=document.getElementById('application');
form.innerHTML=groups.map(g=>`<section id="${g.id}"><h2>Section ${g.number}: ${g.title}</h2>${g.note?`<p>${g.note}</p>`:''}<div class="grid">${g.fields.map(input).join('')}</div></section>`).join('')+`
<section id="financial"><h2>Section 4: Financial Information</h2>
<p class="fin-intro">Provide your institution's estimated <strong>Cost of Attendance</strong> and confirmed gift aid for one full academic year (<strong>${academicYear}</strong>).</p>
<div class="fin-doc-callout"><strong>Required document:</strong> Attach your official Financial Aid Offer or Cost of Attendance estimate from your school. <a class="upload-link" href="#uploadDocuments">Upload documents below</a></div>

<div class="fin-card">
<div class="fin-card-head"><span class="fin-step">Part A</span><h3>Estimated Cost of Attendance (${academicYear})</h3><p class="hint">Enter your school's full-year estimate for billable and non-billable expenses. Enter 0 if an item does not apply.</p></div>
<div class="money-table"><div class="money-grid table-head"><strong>Expense Category</strong><strong>Full Academic Year ($)</strong></div>${costItems.map(c=>`<div class="money-grid"><div class="cost-label-wrap"><label for="${c.name}">${c.label}</label><span class="cost-sub">${c.sub}</span></div>${moneyInput(c.name,c.label)}</div>`).join('')}<div class="total"><span>A. Total Estimated Cost of Attendance (${academicYear})</span><output id="annual_estimated_cost" aria-live="polite">$0.00</output></div></div>
<p id="costHint" class="hint">Totals update automatically as you type. Enter 0 if a cost does not apply.</p>
</div>

<div class="fin-card">
<div class="fin-card-head"><span class="fin-step">Part B</span><h3>Federal &amp; Institutional Financial Aid (${academicYear})</h3><p class="hint">Indicate whether you have completed federal or school-based financial aid applications for the upcoming academic year.</p></div>
<div class="grid"><div class="full" id="fafsaStatus">${yesNo('fafsa_submitted',`Have you submitted the FAFSA for ${academicYear}?`)}</div>${input(F('student_aid_index','Student Aid Index (SAI)','text',false,'Shown on your FAFSA Submission Summary, if submitted.'))}<div class="full fin-doc-callout"><strong>Required document (if FAFSA submitted):</strong> Attach your FAFSA Submission Summary (only the first two pages), showing your Student Aid Index. Please do not submit your entire FAFSA application. <a class="upload-link" href="#uploadDocuments">Upload documents below</a></div>${input(F('no_fafsa_explanation','If you did not submit the FAFSA, please explain','textarea',true))}<div class="full" id="schoolAidStatus">${yesNo('school_aid_applied','Have you applied for institutional financial aid through your school?')}</div>${input(F('school_aid_explanation','If you did not apply for institutional financial aid, please explain','textarea',true))}</div>
</div>

<div class="fin-card">
<div class="fin-card-head"><span class="fin-step">Part C</span><h3>Confirmed Grants &amp; Scholarships (Gift Aid, ${academicYear})</h3><p class="hint">List institutional, federal, state, or outside grants and scholarships already confirmed for ${academicYear} (gift aid that does not need to be repaid). Include athletic scholarships or other athletics-based financial aid. Do not include student loans or work-study.</p></div>
<div class="money-table awards-table"><div class="awards-grid table-head"><strong>Name</strong><strong>Institution</strong><strong>Amount ($)</strong></div>${Array.from({length:5},(_,i)=>{const n=i+1;labels[`aid_${n}_name`]=`Scholarship or grant ${n} name`;labels[`aid_${n}_institution`]=`Scholarship or grant ${n} institution`;return `<div class="awards-grid"><label class="sr-only" for="aid_${n}_name">Scholarship or grant ${n} name</label><input id="aid_${n}_name" name="aid_${n}_name" aria-label="Scholarship or grant ${n} name" placeholder="Grant or scholarship name" maxlength="240"><label class="sr-only" for="aid_${n}_institution">Scholarship or grant ${n} institution</label><input id="aid_${n}_institution" name="aid_${n}_institution" aria-label="Scholarship or grant ${n} institution" placeholder="School or organization" maxlength="240">${moneyInput(`aid_${n}_amount`,`Scholarship or grant ${n} amount`)}</div>`;}).join('')}<div class="total"><span>B. Total Confirmed Grants &amp; Scholarships (Gift Aid)</span><output id="total_financial_aid" aria-live="polite">$0.00</output></div></div>
</div>

<div class="total unfunded fin-net-cost"><div><span class="net-cost-title">Estimated Remaining Net Cost</span><span class="net-cost-sub">Estimated Cost of Attendance minus Confirmed Gift Aid (A minus B)</span></div><output id="total_not_funded" aria-live="polite">$0.00</output></div>
<p class="hint">Calculated automatically from the figures entered above. Remaining net cost will not display below $0.00.</p>
<div class="fin-context-wrap">${input(F('financial_explanation','Additional Financial Context, Pending Aid, or Unavailable Documents','textarea',true,'Use this space to note a pending financial aid offer, institutional aid review, pending outside scholarships, or special family financial circumstances.'))}</div></section>
<section id="reference"><h2>Section 5: Reference</h2><p>Please provide the name and relationship of your reference below, and include one letter of recommendation from a person outside Fox Chapel Golf Club. Letters from FCGC personnel do not qualify.</p><div class="fin-doc-callout"><strong>Required document:</strong> Upload your letter of recommendation in <a class="upload-link" href="#uploadDocuments">Step 2 (Supporting Documents) below</a>.</div>${input(F('reference_name_relationship','Name and relationship','text',true))}</section>
<section id="essay"><h2>Section 6: Personal Essay &amp; Signatures</h2><p>Prepare a brief personal essay (1 to 2 pages) in your own words detailing your educational and career goals and how this scholarship would help you achieve them. You may include your reasons for seeking this scholarship, the anticipated benefits of attending your school, contributions you hope to make to the campus community, your most significant academic or personal achievement, and any additional context for the committee.</p>
<div class="fin-doc-callout"><strong>Required document:</strong> Upload your 1 to 2 page personal essay (PDF) in <a class="upload-link" href="#uploadDocuments">Step 2 (Supporting Documents) below</a>.</div>
<p class="accuracy-note">Review every answer for accuracy. Your essay must reflect your own experience.</p><div class="signature-grid"><div><h3>Student Signature</h3><div id="studentSignaturePreview" class="signature-preview">Not signed yet</div><button type="button" id="studentSignatureAction" data-sign="student">Sign application</button><button type="button" class="text-button" data-remove-sign="student" hidden>Remove signature</button></div><div><h3>Parent or Guardian Signature</h3><div id="parentSignaturePreview" class="signature-preview">Not signed yet</div><button type="button" id="parentSignatureAction" data-sign="parent">Sign application</button><button type="button" class="text-button" data-remove-sign="parent" hidden>Remove signature</button><p class="hint">If the student is under the age of 18.</p></div></div>
<div class="submission-notice"><p class="delivery">Complete and submit your application on this website. Keep the completed PDF for your records.</p><p><strong>Deadline: ${escapeHtml(config.deadline)}</strong></p><p>Disclaimer: This scholarship is not an employee bonus. Applying does not guarantee an interview or a scholarship.</p></div>
<div class="fin-context-wrap">${input(F('additional_information','Additional Information','textarea',true,'Identify the section you are explaining. Long answers continue on an extra page.'))}</div></section>`;

let signatures={};
const confirmEmailInput=document.getElementById('confirmationEmail');
let confirmEmailCustomized=false;
if(confirmEmailInput){
 confirmEmailInput.addEventListener('input',()=>{
  const val=confirmEmailInput.value.trim();
  confirmEmailCustomized=val.length>0&&val!==(form.elements.email?.value||'').trim();
  update();
  remember();
 });
}
function collectStructured(data){
 for(const group of form.querySelectorAll('[data-bullets]')){
  const name=group.dataset.bullets;
  const items=[...group.querySelectorAll('[data-bullet-input]')].map(el=>el.value.trim().replace(/^[•*-]\s*/,'')).filter(Boolean);
  data[name]=items.map(item=>`• ${item}`).join('\n');
 }
 const testGroup=form.querySelector('[data-tests="test_scores"]');
 if(testGroup){
  const act=testGroup.querySelector('[data-test-score="ACT"]')?.value.trim()||'';
  const sat=testGroup.querySelector('[data-test-score="SAT"]')?.value.trim()||'';
  const others=[...testGroup.querySelectorAll('[data-test-other]')].map(row=>({
   name:row.querySelector('[data-test-other-name]')?.value.trim()||'',
   score:row.querySelector('[data-test-other-score]')?.value.trim()||''
  })).filter(o=>o.name||o.score);
  const lines=[];
  if(act)lines.push(`• ACT: ${act}`);
  if(sat)lines.push(`• SAT: ${sat}`);
  for(const o of others){
   if(o.name&&o.score)lines.push(`• ${o.name}: ${o.score}`);
   else if(o.name)lines.push(`• ${o.name}`);
   else if(o.score)lines.push(`• Other: ${o.score}`);
  }
  data.test_scores=lines.join('\n');
  data._structured_test_scores={act,sat,others};
 }
 for(const group of form.querySelectorAll('[data-jobs]')){
  const name=group.dataset.jobs;
  const rows=[...group.querySelectorAll('[data-job-row]')].map(row=>({
   employer:row.querySelector('[data-job-field="employer"]')?.value.trim()||'',
   position:row.querySelector('[data-job-field="position"]')?.value.trim()||'',
   start:row.querySelector('[data-job-field="start"]')?.value.trim()||'',
   end:row.querySelector('[data-job-field="end"]')?.value.trim()||''
  })).filter(r=>r.employer||r.position||r.start||r.end);
  data[name]=rows.map(r=>{
   const title=[r.employer,r.position].filter(Boolean).join(' - ');
   const dates=r.start&&r.end?`${r.start} - ${r.end}`:(r.start||r.end);
   return title&&dates?`• ${title} (${dates})`:`• ${title||dates}`;
  }).join('\n');
  data[`_structured_${name}`]=rows;
 }
}
function values({keepInactiveRelationshipFields=false}={}){
  const data={};
  for(const el of form.elements){
   if(!el.name)continue;
   if(el.type==='checkbox')data[el.name]=el.checked;
   else if(el.type==='radio'){if(el.checked)data[el.name]=el.value;}
   else data[el.name]=el.value;
  }
  collectStructured(data);
  data.relationship_employee=['employee','both'].includes(data.club_relationship);
  data.relationship_child_of_employee=['child','both'].includes(data.club_relationship);
  data.relationship_caddie=data.club_relationship==='caddie';
  if(!keepInactiveRelationshipFields){
   if(!data.relationship_employee){data.club_position='';data.employment_start_date='';}
   if(!data.relationship_child_of_employee){data.club_parent_name='';data.club_parent_start_date='';}
   if(!data.relationship_caddie)data.caddie_start_date='';
  }
  if(confirmEmailInput)data.confirmation_email=confirmEmailInput.value.trim();
  data.signatures=signatures;
  data.testApplication=false;
  return data;
 }
function cents(value){const s=String(value??'').trim().replace(/^\$/,'');if(!s)return 0;if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{0,2})?$/.test(s)&&!/^\.\d{1,2}$/.test(s))return NaN;const [a,b='']=s.replaceAll(',','').split('.');const n=Number(a||0)*100+Number((b+'00').slice(0,2));return Number.isSafeInteger(n)&&n<=999999999999? n:NaN;}
function totals(data){const parsed=moneyNames.map(n=>cents(data[n]));if(parsed.some(n=>!Number.isFinite(n)))return null;const a=parsed.slice(0,3).reduce((a,b)=>a+b,0);const b=parsed.slice(3).reduce((a,b)=>a+b,0);return {annual_estimated_cost:a,total_financial_aid:b,total_not_funded:Math.max(0,a-b)};}
const usd=n=>(n/100).toLocaleString('en-US',{style:'currency',currency:'USD'});
const reviewList=document.getElementById('unfinishedItems');
 const reviewReadiness=document.getElementById('reviewReadiness');
 const reviewChecklist=document.getElementById('reviewChecklist');
 const documentChecklist=document.getElementById('requiredDocuments');
 const supportingFileInput=document.getElementById('supportingFiles');
 const documents=[
  {id:'essay',label:'Personal essay'},
  {id:'recommendation',label:'Letter of recommendation'},
  {id:'school',label:'School acceptance letter, financial aid offer or cost estimate'},
  {id:'fafsa',label:'FAFSA Submission Summary'}
 ];
 const meaningfulName=value=>/^\S+(?:\s+\S+)+$/.test(String(value||'').trim());
 const validDeliveryEmail=value=>/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(value)&&value.length<=240;
 const exception=(data,id)=>String(data['unavailable_'+id]||'').trim();
 const applies=(data,id)=>id!=='fafsa'||data.fafsa_submitted==='Yes';
 let latestReviewItems='';
 function reviewIssues(data){
  const byId=new Map();
  const add=(label,id,beforePreview=true)=>{if(!byId.has(id))byId.set(id,{label,id,beforePreview});};
  const field=(name,label=labels[name]||name)=>{if(!String(data[name]??'').trim())add(label,name);};
  if(!meaningfulName(data.applicant_name))add('Full name (first and last)','applicant_name');
  field('application_date');
  field('home_address');
  field('home_city','Home city');
  field('home_state','Home state');
  field('home_zip','Home ZIP code');
  field('email','Applicant email');
  if(data.email&&!validDeliveryEmail(data.email.trim()))add('Valid applicant email','email');
  field('phone_number');
  if(!/^\d{1,3}$/.test(data.age)||Number(data.age)<1||Number(data.age)>120)add('Age','age');
  field('birth_date');
  if(!data.club_relationship)add('Relationship to Fox Chapel Golf Club','clubRelationship');
  if(data.relationship_employee){field('club_position');field('employment_start_date');}
  if(data.relationship_child_of_employee){field('club_parent_name');field('club_parent_start_date');}
  if(data.relationship_caddie)field('caddie_start_date');
  field('fall_2027_school');
  field('course_of_study');
  for(const {name,label} of costItems)field(name,label);
  if(!data.fafsa_submitted)add('Whether you submitted the FAFSA','fafsaStatus');
  if(data.fafsa_submitted==='Yes'&&!exception(data,'fafsa'))field('student_aid_index');
  if(data.fafsa_submitted==='No')field('no_fafsa_explanation');
  if(!data.school_aid_applied)add('Whether you applied for school financial aid','schoolAidStatus');
  if(data.school_aid_applied==='No')field('school_aid_explanation');
  field('reference_name_relationship','Reference name and relationship');
  if(!window.FCGCPhoto?.getPreparedPhoto())add('Applicant photo','applicantPhoto');
  const files=Array.from(supportingFileInput.files||[]);
  let uploadsReady=files.length>0;
  try{validateAttachments(files);}catch(error){uploadsReady=false;add(error.message,'supportingFiles');}
  for(const {id,label} of documents){
   if(!applies(data,id))continue;
   const checked=document.getElementById('includes_'+id).checked;
   if(uploadsReady&&checked||exception(data,id))continue;
   if(checked&&!uploadsReady)add('Choose the file or files containing the documents you checked','supportingFiles');
   add(label+' (attach and confirm, or explain why unavailable)','includes_'+id);
  }
  for(const control of form.elements){
   if(!control.id||!control.willValidate||control.validity.valid)continue;
   const label=control.hasAttribute('data-money')
    ? labelForInput(control.id)+' (enter a valid amount)'
    : 'Check '+labelForInput(control.id);
   add(label,control.id);
  }
  if(!data.signatures.student)add('Student signature','studentSignatureAction',false);
  if(Number(data.age)>0&&Number(data.age)<18&&!data.signatures.parent)add('Parent or guardian signature','parentSignatureAction',false);
  if(confirmEmailInput&&(!confirmEmailInput.validity.valid||!validDeliveryEmail((data.confirmation_email||data.email||'').trim())))add('Valid confirmation email','confirmationEmail',false);
  if(!document.getElementById('submissionConsent').checked)add('Final review acknowledgment','submissionConsent',false);
  return [...byId.values()];
 }
 function labelForInput(name){
  const control=document.getElementById(name);
  return labels[name]||control?.getAttribute('aria-label')||control?.labels?.[0]?.textContent.trim()||name;
 }
 function renderReviewIssues(data){
  const issues=reviewIssues(data);
  const key=JSON.stringify(issues);
  if(key===latestReviewItems)return;
  latestReviewItems=key;
  const items=issues.map(({label,id})=>{
   const row=document.createElement('li');
   const link=document.createElement('a');
   link.textContent=label;
   link.href='#'+id;
   row.append(link);
   return row;
  });
  reviewList.replaceChildren(...items);
  reviewReadiness.textContent=issues.length
   ? (issues.length===1?'1 item needs attention.':issues.length+' items need attention.')
   : 'All required fields and confirmations are complete.';
 }
 reviewList.addEventListener('click',event=>{
  const link=event.target.closest('a');
  if(!link)return;
  event.preventDefault();
  const target=document.getElementById(link.hash.slice(1));
  const control=target?.matches('input,textarea,button,select')?target:target?.querySelector('input,textarea,button,select');
  if(control){control.focus();control.scrollIntoView({block:'center'});}
 });
 function update(){const data=values();
  document.getElementById('fafsaDocument').hidden=data.fafsa_submitted!=='Yes';
  for(const group of form.querySelectorAll('[data-relation]')){
   const role=group.dataset.relation;
   group.hidden=data.club_relationship!==role&&!(data.club_relationship==='both'&&role!=='caddie');
  }
if(confirmEmailInput&&!confirmEmailCustomized){confirmEmailInput.value=data.email||'';data.confirmation_email=(data.email||'').trim();}const confirmDisplay=data.confirmation_email||data.email||'not entered';document.getElementById('reviewIdentity').textContent=`Check before sending: Applicant: ${data.applicant_name||'not entered'} · Confirmation email: ${confirmDisplay} · Academic year: ${academicYear}`;const t=totals(data);for(const n of moneyNames){const el=form.elements[n];el.setCustomValidity(Number.isFinite(cents(data[n]))?'':'Enter a dollar amount of 0 or more, with up to two decimal places.');el.setAttribute('aria-invalid',String(!Number.isFinite(cents(data[n]))));}for(const n of ['annual_estimated_cost','total_financial_aid','total_not_funded'])document.getElementById(n).textContent=t?usd(t[n]):'Check amount';document.getElementById('costHint').textContent=moneyNames.slice(0,3).every(n=>String(data[n]).trim())?'All three cost rows have an amount.':'Running total of amounts entered. Fill all three cost rows (use 0 if none) before downloading.';renderReviewIssues(data);}

let dirty=false,prepared=null,currentUrl=null,submitted=false,submitting=false,answerRevision=0;
function updateSubmitState(){document.getElementById('submitApplication').disabled=submitted||submitting||!config.canSubmit||!document.getElementById('submissionConsent').checked;}
document.getElementById('submissionConsent').addEventListener('change',()=>{updateSubmitState();renderReviewIssues(values());});
function lockSubmitted(){submitted=true;documentChecklist.disabled=true;try{localStorage.removeItem(draftKey);}catch{}form.querySelectorAll('input,textarea,select,button').forEach(el=>el.disabled=true);for(const id of ['confirmationEmail','applicantPhoto','clearPhoto','supportingFiles','clearAttachments','saveDraft','loadDraft','restoreProgress','rememberProgress','forgetProgress','submissionConsent','reviewCover','reviewApplication']){const el=document.getElementById(id);if(el)el.disabled=true;}const rb=document.getElementById('restoreBanner');if(rb)rb.hidden=true;document.getElementById('submitApplication').disabled=true;document.getElementById('submitApplication').textContent='Submitted';}
const draftKey=`fcgc-progress-${year}`,status=document.getElementById('draftStatus'),restoreBanner=document.getElementById('restoreBanner'),restoreSummary=document.getElementById('restoreSummary');
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}
function draft(){return {schema:'fcgc-application-v2',year,answers:values({keepInactiveRelationshipFields:true}),savedAt:new Date().toISOString()};}
function remember(){if(document.getElementById('rememberProgress').checked)try{localStorage.setItem(draftKey,JSON.stringify(draft()));status.textContent='✓ Progress saved automatically in this browser (stays on this device until submitted or cleared).';if(restoreBanner)restoreBanner.hidden=true;}catch{status.textContent='This browser blocked automatic saving (for example, Private/Incognito mode). Open "Switching computers" below to download a backup file instead.';}}
function changed(){if(submitted)return;answerRevision++;dirty=true;prepared=null;document.getElementById('reviewStatus').textContent='';document.getElementById('submissionConsent').checked=false;updateSubmitState();renderReviewIssues(values());document.getElementById('downloadReady').hidden=true;document.getElementById('downloadStatus').textContent='';document.getElementById('submitStatus').textContent='';remember();}
function renderSignatures(){for(const role of ['student','parent']){const box=document.getElementById(role+'SignaturePreview'),sig=signatures[role];box.replaceChildren();if(sig?.image){const image=document.createElement('img');image.src=sig.image;image.alt=`Signature of ${sig.name}`;box.append(image);}const text=document.createElement('span');text.textContent=sig?`${sig.name} · signed`:'Not signed yet';box.append(text);document.querySelector(`[data-remove-sign="${role}"]`).hidden=!sig;}}
function formatDateTyping(raw){
 const s=String(raw||'').trim();if(!s)return '';
 const iso=s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
 if(iso)return `${iso[2].padStart(2,'0')}/${iso[3].padStart(2,'0')}/${iso[1]}`;
 if(/[/.-]/.test(s)){
  const parts=s.split(/[/.-]/).map(p=>p.replace(/\D/g,''));
  const m=parts[0].slice(0,2);
  if(parts.length===1)return m;
  const mp=m.length===1?`0${m}`:m;
  if(parts.length===2){
   const rawDay=parts[1]||'';
   if(!rawDay)return mp?`${mp}/`:'';
   if(rawDay.length<=2)return `${mp}/${rawDay}`;
   return `${mp}/${rawDay.slice(0,2)}/${rawDay.slice(2,6)}`;
  }
  const d=(parts[1]||'').slice(0,2);
  const dp=d.length===1?`0${d}`:d;
  const y=parts.slice(2).join('').slice(0,4);
  if(!y)return dp?`${mp}/${dp}/`:(mp?`${mp}/`:'');
  return `${mp}/${dp}/${y}`;
 }
 const d=s.replace(/\D/g,'').slice(0,8);
 if(d.length<=2)return d;
 if(d.length<=4)return `${d.slice(0,2)}/${d.slice(2)}`;
 return `${d.slice(0,2)}/${d.slice(2,4)}/${d.slice(4)}`;
}
function normalizeDateBlur(raw){
 const s=String(raw||'').trim();if(!s)return '';
 const iso=s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
 if(iso)return `${iso[2].padStart(2,'0')}/${iso[3].padStart(2,'0')}/${iso[1]}`;
 const m=s.match(/^(\d{1,2})\D+(\d{1,2})\D+(\d{2,4})$/);
 if(m){
  const cutoff=(new Date().getFullYear()%100)+2;
  const yy=m[3].length===2?(Number(m[3])>cutoff?`19${m[3]}`:`20${m[3]}`):m[3].slice(0,4);
  return `${m[1].padStart(2,'0')}/${m[2].padStart(2,'0')}/${yy}`;
 }
 return formatDateTyping(s).replace(/\/+$/,'');
}
function formatDateOrPresentTyping(raw){
 const s=String(raw||'').trimStart();if(!s)return '';
 if(/^[A-Za-z]/.test(s))return s.replace(/[^A-Za-z]/g,'').slice(0,12);
 return formatDateTyping(s);
}
function normalizeDateOrPresentBlur(raw){
 const s=String(raw||'').trim();if(!s)return '';
 if(/^[A-Za-z]/.test(s))return /^(p|curr)/i.test(s)?'Present':s.replace(/[^A-Za-z]/g,'').slice(0,12);
 return normalizeDateBlur(s);
}
function formatGpaTyping(raw){
 const s=String(raw||'').replace(/[^0-9.]/g,'');if(!s)return '';
 const dot=s.indexOf('.');
 if(dot!==-1){
  const whole=s.slice(0,dot).replace(/\D/g,'').slice(0,1);
  const frac=s.slice(dot+1).replace(/\D/g,'').slice(0,2);
  return `${whole||'0'}.${frac}`;
 }
 const d=s.replace(/\D/g,'').slice(0,3);
 if(d.length<=1)return d;
 return `${d[0]}.${d.slice(1)}`;
}
function normalizeGpaBlur(raw){
 const s=formatGpaTyping(raw);if(!s)return '';
 const [whole,frac='']=s.split('.');
 return `${whole||'0'}.${frac.padEnd(2,'0').slice(0,2)}`;
}
function formatPhoneTyping(raw){let d=String(raw||'').replace(/\D/g,'');if(d.length===11&&d.startsWith('1'))d=d.slice(1);d=d.slice(0,10);if(!d)return '';if(d.length<=3)return d;if(d.length<=6)return `(${d.slice(0,3)}) ${d.slice(3)}`;return `(${d.slice(0,3)}) ${d.slice(3,6)}-${d.slice(6)}`;}
function todayEasternFormatted(){try{const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',month:'2-digit',day:'2-digit',year:'numeric'}).formatToParts(new Date());const map=Object.fromEntries(parts.map(p=>[p.type,p.value]));return `${map.month}/${map.day}/${map.year}`;}catch{const n=new Date();return `${String(n.getMonth()+1).padStart(2,'0')}/${String(n.getDate()).padStart(2,'0')}/${n.getFullYear()}`;}}
if(form.elements.application_date&&!form.elements.application_date.value){form.elements.application_date.value=todayEasternFormatted();}
function formatFieldValue(el,isBlur){
 const kind=el?.dataset?.format;if(!kind)return;
 let f=el.value;
 if(kind==='date')f=isBlur?normalizeDateBlur(el.value):formatDateTyping(el.value);
 else if(kind==='date-or-present')f=isBlur?normalizeDateOrPresentBlur(el.value):formatDateOrPresentTyping(el.value);
 else if(kind==='phone')f=formatPhoneTyping(el.value);
 else if(kind==='gpa')f=isBlur?normalizeGpaBlur(el.value):formatGpaTyping(el.value);
 if(el.value!==f){el.value=f;if(isBlur)update();}
}
form.addEventListener('submit',e=>e.preventDefault());
form.addEventListener('click',e=>{
 const addBullet=e.target.closest('[data-add-bullet]');
 if(addBullet){
  const name=addBullet.dataset.addBullet,list=form.querySelector(`[data-bullet-list="${name}"]`);
  const count=list?.querySelectorAll('.bullet-row').length||0;
  if(list&&count<15){list.insertAdjacentHTML('beforeend',bulletRowHtml(name,count,name==='siblings_names_and_ages'?'Sibling name and age':'Add another item',true));list.lastElementChild?.querySelector('input')?.focus();}
  return;
 }
 const addTest=e.target.closest('[data-add-test]');
 if(addTest){
  const name=addTest.dataset.addTest,list=form.querySelector(`[data-test-list="${name}"]`);
  const count=list?.querySelectorAll('[data-test-other]').length||0;
  if(list&&count<8){list.insertAdjacentHTML('beforeend',otherTestRowHtml(count,true));list.lastElementChild?.querySelector('input')?.focus();}
  return;
 }
 const addJob=e.target.closest('[data-add-job]');
 if(addJob){
  const name=addJob.dataset.addJob,list=form.querySelector(`[data-job-list="${name}"]`);
  const count=list?.querySelectorAll('[data-job-row]').length||0;
  if(list&&count<10){list.insertAdjacentHTML('beforeend',jobRowHtml(name,count,{},true));list.lastElementChild?.querySelector('input')?.focus();}
  return;
 }
 const rem=e.target.closest('[data-remove-row]');
 if(rem){
  rem.closest('.bullet-row,.test-other-row,.job-row')?.remove();
  if(Object.keys(signatures).length){signatures={};renderSignatures();document.getElementById('signatureStatus').textContent='Your answers changed. Please sign again after reviewing them.';}
  update();changed();
 }
});
form.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&e.target.matches('[data-bullet-input]')){
  e.preventDefault();
  const list=e.target.closest('[data-bullet-list]');if(!list)return;
  const inputs=[...list.querySelectorAll('[data-bullet-input]')];
  const idx=inputs.indexOf(e.target);
  if(idx>=0&&idx<inputs.length-1){inputs[idx+1].focus();}
  else if(e.target.value.trim()&&inputs.length<15){
   const name=e.target.dataset.bulletInput;
   list.insertAdjacentHTML('beforeend',bulletRowHtml(name,inputs.length,name==='siblings_names_and_ages'?'Sibling name and age':'Add another item',true));
   list.lastElementChild?.querySelector('input')?.focus();
  }
 }
});
function onAnswerInput(event){
 if(event.target.matches('[data-document-confirmation]')){changed();return;}
 formatFieldValue(event.target,false);
 if(Object.keys(signatures).length){
  signatures={};
  renderSignatures();
  document.getElementById('signatureStatus').textContent='Your answers changed. Please sign again after reviewing them.';
 }
 update();
 changed();
}
form.addEventListener('input',onAnswerInput);
documentChecklist.addEventListener('input',onAnswerInput);
form.addEventListener('blur',e=>{formatFieldValue(e.target,true);},true);
window.addEventListener('beforeunload',e=>{if(dirty&&!document.getElementById('rememberProgress').checked){e.preventDefault();e.returnValue='';}});
document.getElementById('saveDraft').onclick=()=>{requireCover();const fname=`Fox-Chapel-${year}-Saved-Application.json`;downloadBlob(new Blob([JSON.stringify(draft(),null,2)],{type:'application/json'}),fname);dirty=false;status.textContent=`Saved "${fname}" to your Downloads folder. Do not open it on your computer: when returning on another device, click "Open backup file" and choose "${fname}" from Downloads.`;};
function restoreStructured(answers){
 for(const group of form.querySelectorAll('[data-bullets]')){
  const name=group.dataset.bullets,list=group.querySelector(`[data-bullet-list="${name}"]`);if(!list)continue;
  const ex=BULLET_EXAMPLES[name]||['Item 1','Item 2','Item 3'];
  const items=typeof answers[name]==='string'?answers[name].split(/\r?\n/).map(s=>s.trim().replace(/^[•*-]\s*/,'')).filter(Boolean):[];
  const total=Math.max(ex.length,Math.min(items.length,15));
  list.innerHTML=Array.from({length:total},(_,i)=>bulletRowHtml(name,i,ex[i]||(name==='siblings_names_and_ages'?'Sibling name and age':'Add another item'),i>=ex.length)).join('');
  const inputs=list.querySelectorAll('[data-bullet-input]');
  items.slice(0,total).forEach((val,i)=>{if(inputs[i])inputs[i].value=val.slice(0,160);});
 }
 const testGroup=form.querySelector('[data-tests="test_scores"]');
 if(testGroup){
  const list=testGroup.querySelector('[data-test-list="test_scores"]');
  let act='',sat='',others=[];
  const st=answers._structured_test_scores;
  if(st&&typeof st==='object'){
   act=typeof st.act==='string'?st.act:'';sat=typeof st.sat==='string'?st.sat:'';
   if(Array.isArray(st.others))others=st.others.filter(o=>o&&(o.name||o.score)).slice(0,8);
  }else if(typeof answers.test_scores==='string'&&answers.test_scores.trim()){
   for(const rawLine of answers.test_scores.split(/\r?\n/)){
    const line=rawLine.trim().replace(/^[•*-]\s*/,'');if(!line)continue;
    const mAct=line.match(/^ACT\s*[:\-]\s*(.+)$/i),mSat=line.match(/^SAT\s*[:\-]\s*(.+)$/i);
    if(mAct&&!act)act=mAct[1].trim();
    else if(mSat&&!sat)sat=mSat[1].trim();
    else{const mOther=line.match(/^([^:\-]+?)\s*[:\-]\s*(.+)$/);others.push(mOther?{name:mOther[1].trim(),score:mOther[2].trim()}:{name:line,score:''});}
   }
  }
  const actEl=testGroup.querySelector('[data-test-score="ACT"]'),satEl=testGroup.querySelector('[data-test-score="SAT"]');
  if(actEl)actEl.value=act.slice(0,12);if(satEl)satEl.value=sat.slice(0,12);
  list.querySelectorAll('[data-test-other]').forEach(r=>r.remove());
  const totalOther=Math.max(1,Math.min(others.length,8));
  for(let i=0;i<totalOther;i++)list.insertAdjacentHTML('beforeend',otherTestRowHtml(i,i>0));
  const otherRows=list.querySelectorAll('[data-test-other]');
  others.slice(0,totalOther).forEach((o,i)=>{
   const nEl=otherRows[i]?.querySelector('[data-test-other-name]'),sEl=otherRows[i]?.querySelector('[data-test-other-score]');
   if(nEl)nEl.value=String(o.name||'').slice(0,80);if(sEl)sEl.value=String(o.score||'').slice(0,20);
  });
 }
 for(const group of form.querySelectorAll('[data-jobs]')){
  const name=group.dataset.jobs,list=group.querySelector(`[data-job-list="${name}"]`);if(!list)continue;
  const ex=JOB_EXAMPLES[name]||[{},{}];
  let rows=[];
  const st=answers[`_structured_${name}`];
  if(Array.isArray(st)){rows=st.filter(r=>r&&(r.employer||r.position||r.start||r.end)).slice(0,10);}
  else if(typeof answers[name]==='string'&&answers[name].trim()){
   rows=answers[name].split(/\r?\n/).map(s=>s.trim().replace(/^[•*-]\s*/,'')).filter(Boolean).slice(0,10).map(line=>({employer:line,position:'',start:'',end:''}));
  }
  list.querySelectorAll('[data-job-row]').forEach(r=>r.remove());
  const total=Math.max(ex.length,rows.length);
  for(let i=0;i<total;i++)list.insertAdjacentHTML('beforeend',jobRowHtml(name,i,ex[i]||{},i>=ex.length));
  const jobRows=list.querySelectorAll('[data-job-row]');
  rows.slice(0,total).forEach((r,i)=>{
   const rowEl=jobRows[i];if(!rowEl)return;
   rowEl.querySelector('[data-job-field="employer"]').value=String(r.employer||'').slice(0,80);
   rowEl.querySelector('[data-job-field="position"]').value=String(r.position||'').slice(0,80);
   rowEl.querySelector('[data-job-field="start"]').value=r.start?normalizeDateBlur(r.start):'';
   rowEl.querySelector('[data-job-field="end"]').value=r.end?normalizeDateOrPresentBlur(r.end):'';
  });
 }
}
function restore(data){const savedYear=data.year||(data.schema==='fcgc-2027-v1'?'2027':null);if(!['fcgc-application-v2','fcgc-2027-v1'].includes(data.schema)||!data.answers||typeof data.answers!=='object')throw new Error('Choose a backup file saved by this application.');if(savedYear!==year)throw new Error(`This backup is for ${savedYear}. The current application is for ${year}. Keep the older file for your records.`);const answers=FCGCAnswers.normalize(data.answers);for(const el of form.elements){if(!el.name)continue;const v=answers[el.name];if(el.type==='checkbox')el.checked=v===true;else if(el.type==='radio')el.checked=el.value===v;else el.value=typeof v==='string'?v.slice(0,el.maxLength>0?el.maxLength:8000):'';}restoreStructured(answers);form.querySelectorAll('[data-format]').forEach(el=>{if(el.value)formatFieldValue(el,true);});if(form.elements.application_date&&!form.elements.application_date.value){form.elements.application_date.value=todayEasternFormatted();}if(confirmEmailInput){const ce=typeof answers.confirmation_email==='string'?answers.confirmation_email.trim():'';confirmEmailInput.value=ce||form.elements.email?.value||'';confirmEmailCustomized=Boolean(ce&&ce!==(form.elements.email?.value||'').trim());}signatures={};for(const role of ['student','parent']){const sig=answers.signatures?.[role];if(sig&&typeof sig.name==='string'&&sig.name.length<=160&&typeof sig.at==='string'&&Number.isFinite(Date.parse(sig.at))&&(!sig.image||/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(sig.image)&&sig.image.length<250000))signatures[role]=sig;}document.getElementById('clearAttachments').click();renderSignatures();update();changed();status.textContent='Saved progress restored. Review your answers and re-select your photo and supporting documents before submitting.';}
document.getElementById('loadDraft').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>800000)throw new Error('This backup file is too large.');restore(JSON.parse(await file.text()));}catch(err){status.textContent=err.message;}e.target.value='';};
document.getElementById('rememberProgress').onchange=e=>{if(e.target.checked)remember();else{try{localStorage.removeItem(draftKey);}catch{}if(restoreBanner)restoreBanner.hidden=true;status.textContent='Browser auto-save is off and cleared. Open "Switching computers" below if you want to download a backup file.';}};
document.getElementById('forgetProgress').onclick=()=>{try{localStorage.removeItem(draftKey);}catch{}if(restoreBanner)restoreBanner.hidden=true;status.textContent='Saved progress cleared from this browser. Your currently open answers remain on screen until you close this tab.';};
try{const saved=localStorage.getItem(draftKey);if(saved){const parsed=JSON.parse(saved);const when=parsed?.savedAt&&Number.isFinite(Date.parse(parsed.savedAt))?new Date(parsed.savedAt).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'earlier';if(restoreSummary)restoreSummary.textContent=`Saved progress from ${when} was found in this browser.`;if(restoreBanner)restoreBanner.hidden=false;document.getElementById('restoreProgress').onclick=()=>{try{restore(parsed);document.getElementById('rememberProgress').checked=true;if(restoreBanner)restoreBanner.hidden=true;}catch(e){status.textContent=e.message;}};}}catch{}
const dialog=document.getElementById('signatureDialog'),canvas=document.getElementById('signatureCanvas'),ctx=canvas.getContext('2d');let signingRole='student',drawing=false,drawn=false,lastPoint=null,signatureMode='draw';
function clearPad(){ctx.clearRect(0,0,canvas.width,canvas.height);ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#172938';drawn=false;}
function point(e){const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];}
canvas.addEventListener('pointerdown',e=>{if(signatureMode!=='draw')return;drawing=true;canvas.setPointerCapture(e.pointerId);ctx.beginPath();lastPoint=point(e);ctx.moveTo(...lastPoint);e.preventDefault();});
canvas.addEventListener('pointermove',e=>{if(!drawing)return;const next=point(e);if(!lastPoint||Math.hypot(next[0]-lastPoint[0],next[1]-lastPoint[1])<.5)return;drawn=true;ctx.lineTo(...next);ctx.stroke();lastPoint=next;});
canvas.addEventListener('pointerup',()=>{drawing=false;});canvas.addEventListener('pointercancel',()=>{drawing=false;});
for(const button of document.querySelectorAll('[data-sign]'))button.onclick=()=>{signingRole=button.dataset.sign;document.getElementById('signatureTitle').textContent=signingRole==='student'?'Student Signature':'Parent or Guardian Signature';document.getElementById('signerName').value=signatures[signingRole]?.name||(signingRole==='student'?form.elements.applicant_name.value:'');document.getElementById('signatureConsent').checked=false;document.getElementById('signatureError').textContent='';clearPad();dialog.showModal();document.getElementById('signerName').focus();};
for(const button of document.querySelectorAll('[data-remove-sign]'))button.onclick=()=>{delete signatures[button.dataset.removeSign];renderSignatures();changed();};
document.getElementById('clearSignature').onclick=clearPad;
document.getElementById('cancelSignature').onclick=()=>dialog.close();
for(const input of document.querySelectorAll('[name="signatureMode"]'))input.onchange=()=>{signatureMode=input.value;document.getElementById('drawSignature').hidden=signatureMode!=='draw';document.getElementById('typedSignature').hidden=signatureMode!=='type';document.getElementById('typedSignature').textContent=document.getElementById('signerName').value;};
document.getElementById('signerName').oninput=e=>{document.getElementById('typedSignature').textContent=e.target.value;};
document.getElementById('useSignature').onclick=()=>{const name=document.getElementById('signerName').value.trim();if(!name||!document.getElementById('signatureConsent').checked||signatureMode==='draw'&&!drawn){document.getElementById('signatureError').textContent='Enter your full name, add your signature, and check the consent box.';return;}if(signingRole==='student'&&name.toLocaleLowerCase().replace(/\s+/g,' ')!==form.elements.applicant_name.value.trim().toLocaleLowerCase().replace(/\s+/g,' ')){document.getElementById('signatureError').textContent='Your signature name must match the applicant name in Section 1. Check both before signing.';return;}signatures[signingRole]={name,at:new Date().toISOString(),method:signatureMode,image:signatureMode==='draw'?canvas.toDataURL('image/png'):null};renderSignatures();changed();document.getElementById('signatureStatus').textContent='Signature added. Changes to your answers will require a new signature.';dialog.close();};
window.scholarship={values,cents,totals,moneyNames,makePdf:data=>FCGCPdf.create(data,config,{labels,applicantPhoto:window.FCGCPhoto?.getPreparedPhoto()||null})};
function checkCosts(){
  update();
  const data=values();
  const nativeValid=form.checkValidity();
  if(!nativeValid||reviewIssues(data).some(issue=>issue.beforePreview)){
   reviewChecklist.focus();
   throw new Error('Complete the required items listed in the review checklist.');
  }
  return data;
 }
async function prepare(){if(submitted&&prepared)return prepared;requireCover();const data=checkCosts();if(!data.applicant_name.trim())throw new Error('Enter your full name for the personalized cover letter.');if(prepared)return prepared;const revision=answerRevision,files=window.FCGCAttachments?await window.FCGCAttachments.getPreparedFiles():Array.from(document.getElementById('supportingFiles').files),applicantPhoto=window.FCGCPhoto?.getPreparedPhoto()||null;validateAttachments(files);const bytes=await appendAttachments(await FCGCPdf.create(data,config,{labels,applicantPhoto}),files);if(revision!==answerRevision)throw new Error('Your answers or documents changed while the packet was preparing. Review the updated application again.');prepared={file:new File([bytes],`${year}-Fox-Chapel-Scholarship-Application.pdf`,{type:'application/pdf'}),photoFile:applicantPhoto?.file||null,id:crypto.randomUUID()};return prepared;}
function showDownload(file){if(currentUrl)URL.revokeObjectURL(currentUrl);currentUrl=URL.createObjectURL(file);const link=document.getElementById('openPdf');link.href=currentUrl;link.download=file.name;document.getElementById('downloadReady').hidden=false;document.getElementById('sharePdf').hidden=!(navigator.canShare&&navigator.canShare({files:[file]}));return link;}
const reviewDialog=document.getElementById('applicationReviewDialog'),reviewFrame=document.getElementById('applicationReviewFrame');
let reviewUrl=null,reviewRequest=0;
function clearReviewPreview(){reviewFrame.removeAttribute('src');document.getElementById('reviewPdfLink').removeAttribute('href');if(reviewUrl){URL.revokeObjectURL(reviewUrl);reviewUrl=null;}}
reviewDialog.addEventListener('close',()=>{reviewRequest++;clearReviewPreview();});
document.getElementById('backToApplication').onclick=()=>{reviewDialog.close();document.getElementById('applicant_name').focus();};
document.getElementById('continueReview').onclick=()=>{reviewDialog.close();document.getElementById('submissionConsent').focus();};
document.getElementById('reviewApplication').onclick=async()=>{const button=document.getElementById('reviewApplication'),message=document.getElementById('reviewStatus'),request=++reviewRequest;button.disabled=true;message.textContent='Preparing your application for review…';try{if(submitted||submitting)throw new Error('This application is already being submitted or has been submitted.');document.getElementById('submissionConsent').checked=false;updateSubmitState();const packet=await prepare();if(request!==reviewRequest)return;clearReviewPreview();reviewUrl=URL.createObjectURL(packet.file);document.getElementById('reviewPdfLink').href=reviewUrl;reviewFrame.src=reviewUrl+'#view=FitH';reviewDialog.showModal();document.getElementById('backToApplication').focus();message.textContent='Review the packet, then return to make changes or continue to final confirmation.';}catch(e){message.textContent=e.message;}finally{button.disabled=submitted||submitting;}};

window.addEventListener('fcgc-attachments-changed',()=>{
 for(const {id} of documents)document.getElementById('includes_'+id).checked=false;
 changed();
});
window.addEventListener('fcgc-photo-changed',changed);
document.getElementById('download').onclick=async()=>{const button=document.getElementById('download'),message=document.getElementById('downloadStatus');button.disabled=true;try{message.textContent='Preparing your completed PDF…';const p=await prepare();showDownload(p.file).click();dirty=false;message.textContent='Your completed PDF is ready. Downloading does not submit it.';}catch(e){message.textContent=e.message;}finally{button.disabled=false;}};
document.getElementById('sharePdf').onclick=async()=>{if(prepared)try{await navigator.share({files:[prepared.file],title:`${year} Scholarship Application`});}catch(e){if(e.name!=='AbortError')document.getElementById('downloadStatus').textContent='Use the Open / save link to save your PDF.';}};
document.getElementById('submitApplication').onclick=async()=>{const button=document.getElementById('submitApplication'),message=document.getElementById('submitStatus');message.textContent='';if(submitting)return;try{if(submitted)throw new Error('This application has already been submitted and cannot be changed.');const data=checkCosts();if(!data.applicant_name.trim()||!data.email.trim()){form.elements[!data.applicant_name.trim()?'applicant_name':'email'].focus();throw new Error('Enter your name and email address before submitting.');}const confirmEmail=(data.confirmation_email||data.email||'').trim();if(!validDeliveryEmail(confirmEmail)||(confirmEmailInput&&!confirmEmailInput.checkValidity())){confirmEmailInput.focus();throw new Error('Enter a valid confirmation email address.');}if(!/^\d{1,3}$/.test(data.age)||Number(data.age)<1||Number(data.age)>120){form.elements.age.focus();throw new Error('Enter your age so we can check the parent or guardian signature requirement.');}if(!signatures.student)throw new Error('Please sign the application in Section 6.');if(Number(data.age)<18&&!signatures.parent)throw new Error('A parent or guardian must sign in Section 6 because the applicant is under 18.');if(!document.getElementById('submissionConsent').checked)throw new Error('Confirm that you reviewed the application and want to send it to the listed recipients.');requireCover();if(!config.canSubmit)throw new Error('Online submission is temporarily unavailable. Save your progress and contact the Foundation.');submitting=true;updateSubmitState();message.textContent='Preparing and sending your signed application…';const p=await prepare(),body=new FormData();body.append('pdf',p.file);if(p.photoFile)body.append('photo',p.photoFile);body.append('submissionId',p.id);body.append('year',year);body.append('revision',config.revision);body.append('name',data.applicant_name);body.append('email',data.email);body.append('confirmationEmail',confirmEmail);body.append('age',data.age);body.append('studentSigned',String(!!signatures.student));body.append('parentSigned',String(!!signatures.parent));body.append('consent','true');body.append('coverLetterAcknowledged','true');body.append('coverLetterVersion',coverVersion);body.append('testApplication',String(!!data.testApplication));body.append('website',document.getElementById('website').value);body.append('token',config.submissionToken||'');const response=await fetch('/api/applications',{method:'POST',body});const result=await response.json();if(!response.ok)throw new Error(result.error||'Submission did not complete. Your answers are still here.');showDownload(p.file);dirty=false;message.textContent=`Application submitted. Reference: ${result.reference}. ${result.confirmationAccepted?`A confirmation email has been sent to ${confirmEmail}.`:'The confirmation email could not be sent; keep this reference and your PDF.'} This does not indicate a scholarship decision.`;lockSubmitted();message.textContent+=' This submitted application is final and cannot be edited.';}catch(e){message.textContent=e.message;}finally{submitting=false;updateSubmitState();}};
document.querySelectorAll('[data-year]').forEach(el=>el.textContent=year);document.querySelectorAll('[data-deadline]').forEach(el=>el.textContent=config.deadline);
if(config.customCoverLetter){for(const id of ['coverLetterPdfLink','reviewCoverLink']){const link=document.getElementById(id);if(link)link.href='/api/cover-letter';}}
document.getElementById('recipients').textContent=config.submissionRecipients.join(', ');
updateSubmitState();
const noticeEl=document.getElementById('emailSetupNotice');
if(config.canSubmit){
  noticeEl.hidden=true;
}else{
  noticeEl.hidden=false;
  if(config.closedReason==='deadline-passed'){
    noticeEl.textContent=config.closedNotice||`The ${year} scholarship application deadline (${config.deadline}) has passed. Online submission is closed.`;
  }else if(config.closedReason==='manually-closed'){
    noticeEl.textContent=config.closedNotice||'Online submissions are currently closed by the Scholarship Foundation. Save your progress and contact the Foundation if you have questions.';
  }
}
// Synchronize ARIA aria-invalid with native :user-invalid only after user interaction.
const touchedFields=new WeakSet();
form.querySelectorAll('input,textarea').forEach(el=>{if(!el.hasAttribute('aria-invalid'))el.setAttribute('aria-invalid','false');});
form.addEventListener('blur',e=>{const el=e.target;if(!el.matches?.('input,textarea')||el.hasAttribute('data-money'))return;touchedFields.add(el);el.setAttribute('aria-invalid',el.matches(':user-invalid')?'true':'false');},true);
form.addEventListener('input',e=>{const el=e.target;if(!el.matches?.('input,textarea')||el.hasAttribute('data-money')||!touchedFields.has(el))return;el.setAttribute('aria-invalid',el.matches(':user-invalid')?'true':'false');});
document.getElementById('loading').hidden=true;document.getElementById('applicationContent').hidden=false;document.title=`${year} Fox Chapel Scholarship Application`;update();renderSignatures();
}
fetch('/api/application',{cache:'no-store'}).then(async r=>{if(!r.ok)throw new Error('The current application settings could not load. Please refresh this page.');return r.json();}).then(startApplication).catch(error=>{document.getElementById('loading').textContent=error.message;});
