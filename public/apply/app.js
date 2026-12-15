'use strict';
async function startApplication(config){
window.applicationConfig=config;
const year=config.year,academicYear=`${year}-${Number(year)+1}`,schoolYear=`${year}–${Number(year)+1}`;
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
beginButton.onclick=()=>{if(!letterScrolledToEnd){warnMustScroll();return;}if(!coverCheck.checked||(eligCheck&&!eligCheck.checked))return;coverAcknowledged=true;document.getElementById('coverLetterGate').hidden=true;document.getElementById('applicationWorkflow').hidden=false;window.scrollTo({top:0,behavior:'auto'});const startHeading=document.getElementById('workflowStartHeading');if(startHeading){startHeading.focus({preventScroll:true});startHeading.scrollIntoView({block:'start',behavior:'auto'});}autoGrowAll();renderSummary();jumped({ms:0,scroll:false});};
const reviewCoverBtn=document.getElementById('reviewCover');if(reviewCoverBtn)reviewCoverBtn.onclick=()=>{coverAcknowledged=false;coverCheck.checked=false;if(eligCheck)eligCheck.checked=false;if(coverScrollbox){letterScrolledToEnd=false;coverCheck.disabled=true;if(eligCheck)eligCheck.disabled=true;if(ackBlock)ackBlock.classList.add('ack-locked');if(coverScrollWarning)coverScrollWarning.hidden=true;if(coverReadProgress){coverReadProgress.textContent="Please carefully read pages one and two of the Foundation's cover letter. Once you reach the end of page two, the acknowledgment box will unlock to allow you to continue with the application.";coverReadProgress.parentElement?.classList.remove('read-complete');}if(coverPrintBar)coverPrintBar.hidden=true;coverScrollbox.scrollTop=0;}updateBeginEnabled();document.getElementById('applicationWorkflow').hidden=true;document.getElementById('coverLetterGate').hidden=false;document.getElementById('coverLetterTitle').scrollIntoView({block:'start'});};

const F=(name,label,type='text',full=false,hint='',extra={})=>({name,label,type,full,hint,...extra});
const BULLET_EXAMPLES={
 high_school_activities:['e.g., Varsity Golf, Marching Band, Student Council','',''],
 honors_awards:['e.g., National Honor Society, High Honor Roll, AP Scholar','',''],
 interests_hobbies:['e.g., Golf, Piano / music, Robotics / coding','',''],
 volunteer_activities:['e.g., Youth golf clinic, Local food pantry, Park cleanup','',''],
 post_school_clubs:['e.g., Club Golf Team, Campus Symphony, Engineering Society'],
 other_community_involvement:['e.g., Habitat for Humanity, Peer tutoring, Campus food drive'],
 siblings_names_and_ages:['e.g., Alex, 15','']
};
// Every repeating row control shows the word Add; screen readers hear what it adds.
const ADD_LABELS={high_school_activities:'Add an activity',honors_awards:'Add an honor or award',interests_hobbies:'Add an interest or hobby',volunteer_activities:'Add a volunteer activity',post_school_clubs:'Add a club or activity',other_community_involvement:'Add community involvement',siblings_names_and_ages:'Add a sibling'};
const ADD_TEXT='<span aria-hidden="true">+</span> Add';
const JOB_EXAMPLES={
 work_jobs:[
  {employer:'e.g., Fox Chapel Golf Club',position:'e.g., Server'},
  {}
 ],
 post_school_work_jobs:[
  {employer:'e.g., Fox Chapel Golf Club',position:'e.g., Grounds / Pro Shop'}
 ]
};
const groups=[
 {id:'applicant',title:'Applicant information',number:'1',note:'I hereby apply for a Fox Chapel Golf Club Scholarship Foundation scholarship.',fields:[F('applicant_name','Name'),F('application_date','Date','text',false,''),F('home_address','Home address','text',true),{type:'address_row',prefix:'home'},F('email','Email','email'),F('phone_number','Phone number (including area code)','tel',false,''),F('age','Age'),F('birth_date','Birth date','text',false,''),F('club_relationship','Relationship to the Fox Chapel Golf Club','relationship',true)]},
 {id:'family',title:'Family information',number:'2',fields:[F('parent_guardian_names','Name of parent(s) / guardian(s)','text',true),F('parent_guardian_street','Street address','text',true),{type:'address_row',prefix:'parent_guardian'},{type:'parent_row',role:'mother',label:'Mother'},{type:'parent_row',role:'father',label:'Father'},F('siblings_names_and_ages','Names and ages of brothers and sisters','bullets',true)]},
 {id:'education',title:'Education',number:'3',fields:[F('high_school','High school','text',true),F('high_school_gpa','GPA','text',false,'Enter your GPA exactly as your school reports it.'),F('high_school_graduation','Graduation date','text',false,''),F('high_school_activities','High school activities (athletics, clubs, music, arts, etc.)','bullets',true),F('honors_awards','Honors / awards','bullets',true),F('test_scores','Test and score (ACT, SAT, other)','tests',true),F('interests_hobbies','Interests / hobbies','bullets',true),F('work_jobs','Work / jobs','jobs',true),F('volunteer_activities','Volunteer activities / community involvement','bullets',true),F('fall_2027_school',`Qualified school / college for Fall ${year} you plan to attend`,'text',true),F('course_of_study','Course of study / program you wish to pursue','text',true,'',{placeholder:'e.g., Bachelor of Science in Education, Minor in Psychology'}),F('terms','Post High School Education','terms',true),F('post_school_clubs','Post high school: clubs, activities, music, arts, etc.','bullets',true),F('other_community_involvement','Post high school: other community / school involvement','bullets',true),F('post_school_work_jobs','Post high school: work / jobs','jobs',true)]}
];
const labels={};
function bulletRowHtml(name,idx,placeholder='',removable=false){
 const siblings=name==='siblings_names_and_ages',ph=idx===0?placeholder:'';
 return `<div class="bullet-row"><input type="text" maxlength="${siblings?240:160}"${ph?` placeholder="${escapeHtml(ph)}"`:''} aria-label="${escapeHtml(labels[name]||name)} item ${idx+1}" data-bullet-input="${name}">${removable?'<button type="button" class="remove-row-btn" data-remove-row aria-label="Remove line" title="Remove line">×</button>':''}</div>`;
}
function otherTestRowHtml(idx,removable=false){
 const namePh=idx===0?'Other test (e.g., AP, IB, CLT)':'';
 const scorePh=idx===0?'Score':'';
 return `<div class="test-row test-other-row" data-test-other><input type="text" maxlength="80"${namePh?` placeholder="${escapeHtml(namePh)}"`:''} aria-label="Other test ${idx+1} name" data-test-other-name><input type="text" maxlength="20"${scorePh?` placeholder="${escapeHtml(scorePh)}"`:''} aria-label="Other test ${idx+1} score" data-test-other-score>${removable?'<button type="button" class="remove-row-btn" data-remove-row aria-label="Remove test" title="Remove test">×</button>':''}</div>`;
}
function jobRowHtml(name,idx,example={},removable=false){
 const empPh=idx===0?(example.employer||''):'',posPh=idx===0?(example.position||''):'',startPh=idx===0?'MM/DD/YYYY':'',endPh=idx===0?'MM/DD/YYYY or Present':'';
 return `<div class="job-row" data-job-row><input type="text" maxlength="80"${empPh?` placeholder="${escapeHtml(empPh)}"`:''} aria-label="${escapeHtml(labels[name]||name)} ${idx+1} employer" data-job-field="employer"><input type="text" maxlength="80"${posPh?` placeholder="${escapeHtml(posPh)}"`:''} aria-label="${escapeHtml(labels[name]||name)} ${idx+1} position" data-job-field="position"><input type="text" inputmode="numeric" maxlength="20"${startPh?` placeholder="${startPh}"`:''} aria-label="${escapeHtml(labels[name]||name)} ${idx+1} start date" data-job-field="start" data-format="date"><input type="text" maxlength="20"${endPh?` placeholder="${endPh}"`:''} aria-label="${escapeHtml(labels[name]||name)} ${idx+1} end date" data-job-field="end" data-format="date-or-present">${removable?'<button type="button" class="remove-row-btn" data-remove-row aria-label="Remove job" title="Remove job">×</button>':''}</div>`;
}
const US_STATES=['AL','AK','AZ','AR','CA','CO','CT','DE','DC','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];
const STATE_OPTIONS=`<option value="">Select</option>${US_STATES.map(s=>`<option value="${s}">${s}</option>`).join('')}`;
function input(f){
 if(f.type==='address_row'){
  const p=f.prefix,who=p==='home'?'':'Parent or guardian ';
  labels[`${p}_city`]=who?`${who}city`:'City';labels[`${p}_state`]=who?`${who}state`:'State';labels[`${p}_zip`]=`${who}ZIP code`;
  return `<div class="address-row"><div class="field"><label for="${p}_city">City</label><input id="${p}_city" name="${p}_city" type="text" maxlength="240" autocomplete="address-level2"></div><div class="field"><label for="${p}_state">State</label><select id="${p}_state" name="${p}_state" autocomplete="address-level1">${STATE_OPTIONS}</select></div><div class="field"><label for="${p}_zip">ZIP code</label><input id="${p}_zip" name="${p}_zip" type="text" inputmode="numeric" maxlength="10" autocomplete="postal-code" data-format="zip"></div></div>`;
 }
 if(f.type==='parent_row'){
  const r=f.role,lbl=f.label;
  labels[`${r}_employer`]=`${lbl}: employer`;labels[`${r}_occupation`]=`${lbl}: occupation`;
  return `<div class="parent-row"><div class="parent-row-label">${escapeHtml(lbl)}</div><div class="field"><label for="${r}_employer">Employer</label><input id="${r}_employer" name="${r}_employer" type="text" maxlength="240"></div><div class="field"><label for="${r}_occupation">Occupation</label><input id="${r}_occupation" name="${r}_occupation" type="text" maxlength="240"></div></div>`;
 }
 labels[f.name]=String(f.label).replace(/ \(optional\)$/,'');
 if(f.type==='relationship'){
  // Four applicant-voice choices. The three legacy flags stay as real named checkboxes (not shown) so saved drafts and the printed marks keep working.
  const choices=[['employee','I work for the Club'],['child','My parent or guardian works for the Club'],['both','My parent or guardian and I both work for the Club'],['caddie','I caddie at the Club']];
  const branch=(key,fields,extra='')=>`<div class="branch-group full" data-branch="${key}" hidden><div class="grid">${fields.map(input).join('')}</div>${extra}</div>`;
  return `<fieldset id="clubRelationship" class="full relationship-group"><legend>${escapeHtml(f.label)}</legend><div class="choices">${choices.map(([v,l])=>`<label><input type="radio" name="club_relationship" value="${v}">${l}</label>`).join('')}</div><button type="button" id="clearRelationship" class="text-button clear-choice" hidden>Clear choice</button><p id="legacyRelationshipNote" class="legacy-answer relationship-note" hidden></p><div class="legacy-flags" hidden>${['employee','child_of_employee','caddie'].map(v=>`<input type="checkbox" name="relationship_${v}" tabindex="-1">`).join('')}</div></fieldset>${branch('employee',[F('club_position','Your position at the Club'),F('employment_start_date','Your start date at the Club','text',false,'')])}${branch('child',[F('club_parent_name','Name of your parent or guardian who works at the Club'),F('club_parent_start_date','Their start date at the Club','text',false,'')])}${branch('caddie',[F('caddie_start_date','Your start date as a caddie at the Club','text',false,'')],'<p class="contractor-note">Caddies are independent contractors, not Club employees, so there is no employee position to enter.</p>')}`;
 }
 if(f.type==='bullets'){
  const ex=BULLET_EXAMPLES[f.name]||['Item 1','Item 2','Item 3'];
  return `<fieldset class="full structured-group" data-bullets="${f.name}"><legend>${escapeHtml(f.label)}</legend><div class="bullet-list" data-bullet-list="${f.name}">${ex.map((ph,i)=>bulletRowHtml(f.name,i,ph,false)).join('')}</div><button type="button" class="add-row-link" data-add-bullet="${f.name}" aria-label="${escapeHtml(ADD_LABELS[f.name]||'Add a line')}">${ADD_TEXT}</button></fieldset>`;
 }
 if(f.type==='tests'){
  return `<fieldset class="full structured-group" data-tests="${f.name}"><legend>${escapeHtml(f.label)}</legend><div class="test-list" data-test-list="${f.name}"><div class="test-row test-head" aria-hidden="true"><span>Test</span><span>Score</span></div><div class="test-row" data-test-fixed="ACT"><span class="test-fixed-label">ACT</span><input type="text" inputmode="numeric" maxlength="12" placeholder="Composite score" aria-label="ACT score" data-test-score="ACT"></div><div class="test-row" data-test-fixed="SAT"><span class="test-fixed-label">SAT</span><input type="text" inputmode="numeric" maxlength="12" placeholder="Total score" aria-label="SAT score" data-test-score="SAT"></div>${otherTestRowHtml(0,false)}</div><button type="button" class="add-row-link" data-add-test="${f.name}" aria-label="Add a test">${ADD_TEXT}</button></fieldset>`;
 }
 if(f.type==='jobs'){
  const ex=JOB_EXAMPLES[f.name]||[{},{}];
  return `<fieldset class="full structured-group" data-jobs="${f.name}"><legend>${escapeHtml(f.label)}</legend><div class="job-list" data-job-list="${f.name}"><div class="job-row job-head" aria-hidden="true"><span>Employer</span><span>Position</span><span>Start date</span><span>End date</span></div>${ex.map((rowEx,i)=>jobRowHtml(f.name,i,rowEx,false)).join('')}</div><button type="button" class="add-row-link" data-add-job="${f.name}" aria-label="Add a job">${ADD_TEXT}</button></fieldset>`;
 }
 if(f.type==='terms')return `<div class="full"><h3>Post High School Education</h3><div class="terms"><div class="term-row term-head" aria-hidden="true"><span>Term</span><span>School</span><span>GPA (by semester)</span><span>Major / interest</span></div>${Array.from({length:6},(_,i)=>`<div class="term-row"><strong>${i+1}</strong>${[['school','School','maxlength="240"'],['gpa','GPA (by semester)','inputmode="decimal" maxlength="20"'],['major','Major / interest','maxlength="240"']].map(([key,label,attrs])=>`<label><span class="sr-only">Term ${i+1}: ${label}</span><input name="term_${i+1}_${key}" id="term_${i+1}_${key}" ${attrs} aria-label="Term ${i+1}: ${label}"></label>`).join('')}</div>`).join('')}</div></div>`;
 const long=['long','textarea'].includes(f.type);
 const limit=({applicant_name:160,phone_number:40,application_date:20,birth_date:20,employment_start_date:20,club_parent_start_date:20,caddie_start_date:20,high_school_graduation:20,high_school_gpa:20,home_state:2,parent_guardian_state:2,home_zip:10,parent_guardian_zip:10,age:3})[f.name]||240;
 const isDateField=['application_date','birth_date','employment_start_date','club_parent_start_date','caddie_start_date','high_school_graduation'].includes(f.name);
 const isGpaField=f.name==='high_school_gpa';
 const extraAttrs=(f.name==='email'?' autocomplete="email" autocorrect="off" autocapitalize="none" spellcheck="false"':f.name==='phone_number'?' autocomplete="tel" inputmode="tel" data-format="phone"':f.name==='applicant_name'?' autocomplete="name"':f.name==='age'?' inputmode="numeric"':isDateField?' inputmode="numeric" placeholder="MM/DD/YYYY" data-format="date"':isGpaField?' inputmode="decimal"':'')+(f.placeholder?` placeholder="${escapeHtml(f.placeholder)}"`:'');
 const hintAttr=f.hint?` aria-describedby="hint-${f.name}"`:'';
 return `<div class="field ${f.full?'full':''}"><label for="${f.name}">${escapeHtml(f.label)}</label>${long?`<textarea id="${f.name}" name="${f.name}" rows="${f.rows||3}" maxlength="8000"${f.cls?` class="${f.cls}"`:''}${hintAttr}></textarea>`:`<input id="${f.name}" name="${f.name}" type="${f.type}" maxlength="${limit}"${extraAttrs}${hintAttr}>`}${f.hint?`<p class="hint" id="hint-${f.name}">${f.hint}</p>`:''}</div>`;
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
labels.reference_name_relationship='Reference name and relationship';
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
<div class="grid">${yesNo('fafsa_submitted',`Have you submitted the FAFSA for ${academicYear}?`)}${input(F('student_aid_index','Student Aid Index (SAI)','text',false,'Shown on your FAFSA Submission Summary, if submitted.'))}<div id="fafsaCallout" class="full fin-doc-callout" hidden><strong>Required document (if FAFSA submitted):</strong> Attach your FAFSA Submission Summary (only the first two pages), showing your Student Aid Index. Please do not submit your entire FAFSA application. <a class="upload-link" href="#uploadDocuments">Upload documents below</a></div>${input(F('no_fafsa_explanation','If you did not submit the FAFSA, please explain','textarea',true,'',{rows:2,cls:'compact-grow'}))}${yesNo('school_aid_applied','Have you applied for institutional financial aid through your school?')}${input(F('school_aid_explanation','If you did not apply for institutional financial aid, please explain','textarea',true,'',{rows:2,cls:'compact-grow'}))}</div>
</div>

<div class="fin-card">
<div class="fin-card-head"><span class="fin-step">Part C</span><h3>Confirmed Grants &amp; Scholarships (Gift Aid) for ${schoolYear}</h3><p class="hint">List grants and scholarships already confirmed for the ${schoolYear} school year (gift aid that does not need to be repaid). Include athletic scholarships and athletic financial aid, including partial awards. Do not include student loans or work-study. Leave blank if none are confirmed yet; you can note pending aid below.</p></div>
<div class="money-table awards-table"><div class="awards-grid table-head"><strong>Name</strong><strong>Institution</strong><strong>Amount ($)</strong></div>${Array.from({length:5},(_,i)=>{const n=i+1;labels[`aid_${n}_name`]=`Scholarship or grant ${n} name`;labels[`aid_${n}_institution`]=`Scholarship or grant ${n} institution`;return `<div class="awards-grid"><label class="sr-only" for="aid_${n}_name">Scholarship or grant ${n} name</label><input id="aid_${n}_name" name="aid_${n}_name" aria-label="Scholarship or grant ${n} name"${i===0?' placeholder="Grant or scholarship name"':''} maxlength="240"><label class="sr-only" for="aid_${n}_institution">Scholarship or grant ${n} institution</label><input id="aid_${n}_institution" name="aid_${n}_institution" aria-label="Scholarship or grant ${n} institution"${i===0?' placeholder="School or organization"':''} maxlength="240">${moneyInput(`aid_${n}_amount`,`Scholarship or grant ${n} amount`)}</div>`;}).join('')}<div class="total"><span>B. Total Confirmed Grants &amp; Scholarships (Gift Aid)</span><output id="total_financial_aid" aria-live="polite">$0.00</output></div></div>
</div>

<div class="total unfunded fin-net-cost"><div><span class="net-cost-title">Estimated Remaining Net Cost</span><span class="net-cost-sub">Estimated Cost of Attendance minus Confirmed Gift Aid (A minus B)</span></div><output id="total_not_funded" aria-live="polite">$0.00</output></div>
<p class="hint">Calculated automatically from the figures entered above. Remaining net cost will not display below $0.00.</p>
<div class="fin-context-wrap">${input(F('financial_explanation','Additional financial aid context / pending aid (optional)','textarea',true,'Use this space to note a pending financial aid offer, an institutional aid review, pending outside scholarships, or special family financial circumstances.',{cls:'note-area'}))}</div></section>
<section id="reference"><h2>Section 5: Reference</h2><p>Please provide the name and relationship of your reference below, and include one letter of recommendation from a person outside Fox Chapel Golf Club. Letters from FCGC personnel do not qualify.</p><div class="fin-doc-callout"><strong>Required document:</strong> Upload your letter of recommendation in <a class="upload-link" href="#uploadDocuments">Step 2 (Supporting Documents) below</a>.</div><div class="grid reference-grid">${input(F('reference_name','Reference name'))}${input(F('reference_relationship','Relationship to you'))}<input type="hidden" id="reference_name_relationship" name="reference_name_relationship"><p id="legacyReference" class="legacy-answer full" hidden></p></div></section>
<section id="essay"><h2>Section 6: Personal Essay &amp; Notes</h2><p>Prepare a brief personal essay (1 to 2 pages) in your own words detailing your educational and career goals and how this scholarship would help you achieve them. You may include your reasons for seeking this scholarship, the anticipated benefits of attending your school, contributions you hope to make to the campus community, your most significant academic or personal achievement, and any additional context for the committee.</p>
<div class="fin-doc-callout"><strong>Required document:</strong> Upload your 1 to 2 page personal essay (PDF) in <a class="upload-link" href="#uploadDocuments">Step 2 (Supporting Documents) below</a>.</div>
<p class="accuracy-note">Review every answer for accuracy. Your essay must reflect your own experience.</p>
${input(F('additional_information','Additional information (optional)','textarea',true,'Optional: share any brief context not covered above (for example, a school transfer or unusual circumstance).',{rows:2,cls:'note-area compact-grow'}))}</section>`;
// Required areas (shared with the printed copy) plus the final-step uploads checked here.
const AREAS=Array.isArray(window.FCGCAnswers?.AREAS)?window.FCGCAnswers.AREAS:[];
const FINAL_AREAS=[{id:'photo',section:'final',label:'Applicant photo',kind:'photo'},{id:'doc_essay',section:'final',label:'Personal essay',kind:'doc',slot:'essay'},{id:'doc_recommendation',section:'final',label:'Recommendation letter',kind:'doc',slot:'recommendation'},{id:'doc_school',section:'final',label:'School acceptance, aid offer or cost estimate',kind:'doc',slot:'school'},{id:'doc_fafsa',section:'final',label:'FAFSA Submission Summary',kind:'doc',slot:'fafsa',when:d=>d.fafsa_submitted==='Yes'}];
const ALL_AREAS=[...AREAS,...FINAL_AREAS],SINGLE_KINDS=['text','name','email','phone','age'];
const NA_TEXT='or choose “Doesn\'t apply to me” and tell us why.';
const NA_EXAMPLES={parent_guardian_names:'e.g., I am an independent student',parent_guardian_address:'e.g., Same as my home address',mother:'e.g., My mother is retired',father:'e.g., My father is retired',siblings_names_and_ages:'e.g., I have no brothers or sisters',high_school:'e.g., I earned a GED instead',high_school_gpa:'e.g., My school does not use GPAs',high_school_graduation:'e.g., I earned a GED instead',high_school_activities:'e.g., I worked after school instead',honors_awards:'e.g., None yet',test_scores:'e.g., I did not take the ACT or SAT',interests_hobbies:'e.g., Work and family fill my free time',work_jobs:'e.g., I have not had a job yet',volunteer_activities:'e.g., Family duties fill my free time',post_high_school_education:`e.g., I start college in fall ${year}`,post_school_clubs:'e.g., I have not joined a club yet',other_community_involvement:'e.g., None yet',post_school_work_jobs:'e.g., I have not worked since high school',student_aid_index:'e.g., My Submission Summary has not arrived yet',gift_aid:'e.g., No grants or scholarships are confirmed yet'};
// What each required area asks for, without its ending. areaMessage finishes the sentence, so the words always match whether the area
// offers "Doesn't apply to me" (na in answers.js).
const AREA_PROMPTS={application_date:"Enter today's date",home_address:'Enter your home street address',birth_date:'Enter your birth date',club_relationship:'Choose your relationship to the Club',club_position:'Enter your position at the Club',employment_start_date:'Enter your start date at the Club',club_parent_name:'Enter the name of your parent or guardian who works at the Club',club_parent_start_date:'Enter their start date at the Club',caddie_start_date:'Enter your start date as a caddie at the Club',parent_guardian_names:'Enter your parent or guardian names',parent_guardian_address:"Enter your parent or guardian's full address",mother:"Enter your mother's employer and occupation",father:"Enter your father's employer and occupation",siblings_names_and_ages:'Add a brother or sister with their age',high_school:'Enter your high school',high_school_gpa:'Enter your GPA',high_school_graduation:'Enter your graduation date',high_school_activities:'Add a high school activity',honors_awards:'Add an honor or award',test_scores:'Enter a test score (ACT, SAT or another test)',interests_hobbies:'Add an interest or hobby',work_jobs:'Add a job',volunteer_activities:'Add a volunteer activity',fall_2027_school:`Enter the school you plan to attend in fall ${year}`,course_of_study:'Enter your course of study',post_high_school_education:'Add the school for at least one term',post_school_clubs:'Add a club or activity',other_community_involvement:'Add your community or school involvement',post_school_work_jobs:'Add a job',fafsa_submitted:'Answer the FAFSA question: choose Yes or No',student_aid_index:'Enter your Student Aid Index',no_fafsa_explanation:'Explain why you did not submit the FAFSA',school_aid_applied:'Answer the school aid question: choose Yes or No',school_aid_explanation:'Explain why you did not apply for institutional financial aid',gift_aid:'List a confirmed grant or scholarship with its amount',reference_name:"Enter your reference's name",reference_relationship:"Enter your reference's relationship to you"};
const NONE_TEXT='If you have none, enter None.';
// A required answer a student may still be waiting for says what to enter in the meantime.
const WAIT_TEXT={student_aid_index:'If it has not arrived yet, say so here.'};
// The inline error for an unanswered area. An area that offers "Doesn't apply to me" says so. One that does not ends plainly, and a list
// also says how to answer when there is nothing to list, so a student is never left without a way forward.
function areaMessage(area){const prompt=AREA_PROMPTS[area.id]||'Answer this question';if(area.na)return `${prompt}, ${NA_TEXT}`;const more=area.kind==='list'?NONE_TEXT:WAIT_TEXT[area.id];return `${prompt}.${more?` ${more}`:''}`;}
const FIELD_MESSAGES={home_city:'Enter your city.',home_state:'Select your state.',home_zip:'Enter your ZIP code.'};
const MONEY_MESSAGE='Enter a dollar amount of 0 or more, with up to two decimal places.',EMAIL_RE=/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
const DOC_TEXT={essay:'your personal essay',recommendation:'your letter of recommendation',school:'your school acceptance letter, financial aid offer, or cost of attendance estimate',fafsa:'the first two pages of your FAFSA Submission Summary'};
const joinWords=list=>list.length<2?list.join(''):`${list.slice(0,-1).join(', ')} and ${list[list.length-1]}`;
function fieldEl(name){const el=form.elements[name];return el&&!el.tagName&&el.length?el[0]:el||null;}
function attachmentsCall(method,...args){const api=window.FCGCAttachments;if(api&&typeof api[method]==='function'){try{return api[method](...args);}catch{}}return undefined;}
// Where an area's inline error (and its "Doesn't apply to me" control) goes: right after the answer block.
function areaContainer(area){
 switch(area.kind){
  case 'list':return form.querySelector(`[data-bullets="${area.id}"]`);
  case 'tests':return form.querySelector(`[data-tests="${area.id}"]`);
  case 'jobs':return form.querySelector(`[data-jobs="${area.id}"]`);
  case 'terms':return fieldEl('term_1_school')?.closest('.terms')?.parentElement||null;
  case 'money':case 'aid':return fieldEl(area.fields[0])?.closest('.money-table')||null;
  case 'multi':return fieldEl(area.fields[area.fields.length-1])?.closest('.address-row,.parent-row')||null;
  case 'radio':return fieldEl(area.id)?.closest('fieldset')||null;
  default:{const el=fieldEl(area.fields[0]),field=el?.closest('.field');return field?(field.querySelector(':scope > .hint')||el):el;}
 }
}
// The visible words stay the same; screen readers also hear which question each toggle and reason box belongs to.
for(const area of AREAS){
 if(!area.na)continue;const anchor=areaContainer(area);if(!anchor)continue;const question=escapeHtml(area.label);
 anchor.insertAdjacentHTML('afterend',`<div class="na-wrap full" data-na-area="${area.id}"><button type="button" class="text-button na-toggle" aria-expanded="false" aria-controls="na-panel-${area.id}" aria-label="Doesn't apply to me: ${question}">Doesn't apply to me</button><div class="na-panel" id="na-panel-${area.id}" hidden><label id="na-label-${area.id}" for="na__${area.id}">Why doesn't this apply?</label><span class="na-question" id="na-question-${area.id}">${question}</span><input id="na__${area.id}" name="na__${area.id}" class="na-input" type="text" maxlength="240" aria-labelledby="na-label-${area.id} na-question-${area.id}" placeholder="${escapeHtml(NA_EXAMPLES[area.id]||'Tell us briefly why')}"></div></div>`);
}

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
  data[name]=items.join('\n');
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
  if(act)lines.push(`ACT: ${act}`);
  if(sat)lines.push(`SAT: ${sat}`);
  for(const o of others){
   if(o.name&&o.score)lines.push(`${o.name}: ${o.score}`);
   else if(o.name)lines.push(o.name);
   else if(o.score)lines.push(`Other: ${o.score}`);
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
   return title&&dates?`${title} (${dates})`:(title||dates);
  }).join('\n');
  data[`_structured_${name}`]=rows;
 }
}
function values(){const data={};for(const el of form.elements){if(!el.name)continue;if(el.type==='checkbox')data[el.name]=el.checked;else if(el.type==='radio'){if(el.checked)data[el.name]=el.value;}else data[el.name]=el.value;}collectStructured(data);for(const name of supersededExplanations())if(name in data)data[name]='';if(confirmEmailInput)data.confirmation_email=confirmEmailInput.value.trim();data.signatures=signatures;data.testApplication=false;return data;}
function cents(value){const s=String(value??'').trim().replace(/^\$/,'');if(!s)return 0;if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{0,2})?$/.test(s)&&!/^\.\d{1,2}$/.test(s))return NaN;const [a,b='']=s.replaceAll(',','').split('.');const n=Number(a||0)*100+Number((b+'00').slice(0,2));return Number.isSafeInteger(n)&&n<=999999999999? n:NaN;}
function totals(data){const parsed=moneyNames.map(n=>cents(data[n]));if(parsed.some(n=>!Number.isFinite(n)))return null;const a=parsed.slice(0,3).reduce((a,b)=>a+b,0);const b=parsed.slice(3).reduce((a,b)=>a+b,0);return {annual_estimated_cost:a,total_financial_aid:b,total_not_funded:Math.max(0,a-b)};}
const usd=n=>(n/100).toLocaleString('en-US',{style:'currency',currency:'USD'});
function update(){syncRelationship();const data=values();if(confirmEmailInput&&!confirmEmailCustomized){confirmEmailInput.value=data.email||'';data.confirmation_email=(data.email||'').trim();}const confirmDisplay=data.confirmation_email||data.email||'not entered';document.getElementById('reviewIdentity').textContent=`Check before sending: Applicant: ${data.applicant_name||'not entered'} · Confirmation email: ${confirmDisplay} · Academic year: ${academicYear}`;const t=totals(data);for(const n of moneyNames){const el=form.elements[n],bad=!Number.isFinite(cents(data[n]));el.setCustomValidity(bad?MONEY_MESSAGE:'');el.setAttribute('aria-invalid',String(bad||!!el.dataset.areaError));}for(const n of ['annual_estimated_cost','total_financial_aid','total_not_funded'])document.getElementById(n).textContent=t?usd(t[n]):'Check amount';document.getElementById('costHint').textContent=moneyNames.slice(0,3).every(n=>String(data[n]).trim())?'All three cost rows have an amount.':'Running total of amounts entered. Fill all three cost rows (use 0 if none) before downloading.';syncConditional(data);refreshErrors(data);scheduleSummary();}
// Club relationship: a choice sets the three legacy flags; with no choice the flags stay exactly as they are (Clear sets them all false).
function syncRelationship(){
 const choice=form.querySelector('input[name="club_relationship"]:checked')?.value||'';
 const flags={employee:form.elements.relationship_employee,child:form.elements.relationship_child_of_employee,caddie:form.elements.relationship_caddie};
 if(choice&&flags.employee&&flags.child&&flags.caddie){flags.employee.checked=choice==='employee'||choice==='both';flags.child.checked=choice==='child'||choice==='both';flags.caddie.checked=choice==='caddie';}
 for(const group of form.querySelectorAll('[data-branch]')){const key=group.dataset.branch;group.hidden=!(choice===key||choice==='both'&&(key==='employee'||key==='child'));}
 const clear=document.getElementById('clearRelationship');if(clear)clear.hidden=!choice;
 const note=document.getElementById('legacyRelationshipNote');
 if(note){const earlier=[['employee','Employee'],['child','Child of employee'],['caddie','Caddie']].filter(([key])=>flags[key]?.checked).map(([,label])=>label);note.hidden=!!choice||!earlier.length;note.textContent=note.hidden?'':`Your earlier saved answer checked: ${joinWords(earlier)}. Choose the option that fits you.`;}
}
function syncConditional(data){
 const fafsaYes=data.fafsa_submitted==='Yes',callout=document.getElementById('fafsaCallout');if(callout)callout.hidden=!fafsaYes;
 attachmentsCall('setFafsaRequired',fafsaYes);
 const legacy=document.getElementById('legacyReference'),earlier=String(data.reference_name_relationship||'').trim();
 if(legacy){legacy.hidden=!earlier;legacy.textContent=earlier?`Your earlier answer: ${earlier}`:'';}
 // "Doesn't apply to me" stays in view on its four questions, also under post high school work / jobs before any term is listed.
}
function syncNaPanels(){for(const wrap of form.querySelectorAll('[data-na-area]')){const input=wrap.querySelector('.na-input'),panel=wrap.querySelector('.na-panel'),toggle=wrap.querySelector('.na-toggle');if(!input||!panel||!toggle)continue;const open=!!input.value.trim();panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));}}
function autoGrow(el){if(!el||!el.getClientRects().length)return;el.style.height='auto';el.style.height=`${el.scrollHeight+el.offsetHeight-el.clientHeight}px`;}
function autoGrowAll(){form.querySelectorAll('textarea.compact-grow').forEach(autoGrow);}
// Required-area checks. Each returns null when the area is complete, or {msg,target} for the inline error and focus.
function missingSlots(data){
 const fafsaFiled=data.fafsa_submitted==='Yes',result=attachmentsCall('missingSlots',{fafsaFiled});if(Array.isArray(result))return result;
 const legacyPicker=document.getElementById('supportingFiles');return legacyPicker?.files?.length?[]:['essay','recommendation','school',...(fafsaFiled?['fafsa']:[])];
}
// The explanations that stand in for a missing required document right now, for the printed packet. A row that has a file, or that no
// longer applies, is left out even if its box still holds text.
function documentNotes(data){const result=attachmentsCall('missingExplanations',{fafsaFiled:data.fafsa_submitted==='Yes'});return Array.isArray(result)?result:[];}
// Explanation boxes that a document has replaced. Their text stays on the page but is left out of the saved answers, so an old explanation
// cannot come back in place of the document when saved progress is restored.
function supersededExplanations(){const result=attachmentsCall('supersededExplanations');return Array.isArray(result)?result:[];}
function jobsProblem(area,na,msg){
 const group=areaContainer(area);if(!group)return null;let complete=0;
 for(const row of group.querySelectorAll('[data-job-row]')){
  const cell=key=>row.querySelector(`[data-job-field="${key}"]`),missing=['employer','position','start','end'].filter(key=>!cell(key)?.value.trim());
  if(missing.length===4)continue;if(!missing.length){complete++;continue;}
  const bits=[];if(missing.includes('employer'))bits.push('the employer');if(missing.includes('position'))bits.push('the position');
  if(missing.includes('start')&&missing.includes('end'))bits.push('the start and end dates (or Present)');else if(missing.includes('start'))bits.push('the start date');else if(missing.includes('end'))bits.push('the end date (or Present)');
  return {msg:`Finish this job: add ${joinWords(bits)}.`,target:cell(missing[0])};
 }
 return complete||na?null:{msg,target:group.querySelector('[data-job-field="employer"]')};
}
function testsProblem(area,na,msg){
 const group=areaContainer(area);if(!group)return null;
 const act=group.querySelector('[data-test-score="ACT"]'),sat=group.querySelector('[data-test-score="SAT"]');
 if(act?.value.trim()||sat?.value.trim())return null;
 const rows=[...group.querySelectorAll('[data-test-other]')].map(row=>({name:row.querySelector('[data-test-other-name]'),score:row.querySelector('[data-test-other-score]')}));
 if(rows.some(r=>r.name?.value.trim()&&r.score?.value.trim())||na)return null;
 const partial=rows.find(r=>r.name?.value.trim()||r.score?.value.trim());
 if(partial){const noName=!partial.name?.value.trim();return {msg:noName?'Finish this test: add the test name.':'Finish this test: add the score.',target:noName?partial.name:partial.score};}
 return {msg,target:act};
}
function aidProblem(data,na,msg){
 let complete=0;
 for(let i=1;i<=5;i++){
  const name=String(data[`aid_${i}_name`]||'').trim(),institution=String(data[`aid_${i}_institution`]||'').trim(),raw=String(data[`aid_${i}_amount`]||'').trim(),amount=cents(raw);
  if(!name&&!institution&&(!raw||amount===0))continue;
  if(!Number.isFinite(amount))return {msg:MONEY_MESSAGE,target:fieldEl(`aid_${i}_amount`)};
  const missing=[];if(!name)missing.push(['name','the name']);if(!institution)missing.push(['institution','the school or organization']);if(!(amount>0))missing.push(['amount','the amount']);
  if(!missing.length){complete++;continue;}
  return {msg:`Finish this grant or scholarship: add ${joinWords(missing.map(m=>m[1]))}.`,target:fieldEl(`aid_${i}_${missing[0][0]}`)};
 }
 return complete||na?null:{msg,target:fieldEl('aid_1_name')};
}
// When a student has opened "Doesn't apply to me" but left the reason empty, that reason box is what needs an answer.
const NA_REASON_MESSAGE='Tell us briefly why this doesn\'t apply to you, or answer the question instead.';
function areaProblem(area,data,missing){
 const problem=coreAreaProblem(area,data,missing);
 if(!problem||!area.na||String(data[`na__${area.id}`]??'').trim())return problem;
 const panel=document.getElementById(`na-panel-${area.id}`),input=fieldEl(`na__${area.id}`);
 return panel&&!panel.hidden&&input?{msg:NA_REASON_MESSAGE,target:input}:problem;
}
function coreAreaProblem(area,data,missing){
 // An optional area (answers.js) can be left blank, so it never needs an answer (still validate partially filled grant or job rows).
 if(area.optional){if(area.kind==='aid')return aidProblem(data,true,areaMessage(area));if(area.kind==='jobs')return jobsProblem(area,true,areaMessage(area));return null;}
 const t=name=>String(data[name]??'').trim(),na=!!(area.na&&t(`na__${area.id}`)),msg=areaMessage(area);
 switch(area.kind){
  case 'name':return t('applicant_name').split(/\s+/).filter(Boolean).length>=2?null:{msg:'Enter your first and last name.',target:fieldEl('applicant_name')};
  case 'email':{const v=t('email'),el=fieldEl('email');if(!v)return {msg:'Enter your email address.',target:el};return EMAIL_RE.test(v)&&!el?.validity?.typeMismatch?null:{msg:'Enter a valid email address, like name@example.com.',target:el};}
  case 'phone':{const digits=t('phone_number').replace(/\D/g,'');return digits.length>=10?null:{msg:digits?'Enter your full phone number, including area code (10 digits).':'Enter your phone number, including area code.',target:fieldEl('phone_number')};}
  case 'age':{const v=t('age');return /^\d{1,3}$/.test(v)&&Number(v)>=1&&Number(v)<=120?null:{msg:v?'Enter your age as a whole number from 1 to 120.':'Enter your age.',target:fieldEl('age')};}
  case 'radio':return t(area.id)?null:{msg,target:fieldEl(area.id)};
  case 'multi':{const empty=area.fields.find(name=>!t(name));return !empty||na?null:{msg:FIELD_MESSAGES[empty]||msg,target:fieldEl(empty)};}
  case 'list':return t(area.id)||na?null:{msg,target:areaContainer(area)?.querySelector('[data-bullet-input]')||null};
  case 'tests':return testsProblem(area,na,msg);
  case 'jobs':return jobsProblem(area,na,msg);
  case 'terms':return [1,2,3,4,5,6].some(i=>t(`term_${i}_school`))||na?null:{msg,target:fieldEl('term_1_school')};
  case 'money':{for(const name of area.fields){const v=t(name);if(!v)return {msg:'Enter all three full-year costs. Use 0 for a cost that does not apply.',target:fieldEl(name)};if(!Number.isFinite(cents(v)))return {msg:MONEY_MESSAGE,target:fieldEl(name)};}return null;}
  case 'aid':return aidProblem(data,na,msg);
  case 'photo':return window.FCGCPhoto?.getPreparedPhoto?.()?null:{msg:'Add your applicant photo.'};
  case 'doc':{if(!missing.includes(area.slot))return null;
   // An open, empty "I can't provide this document" box gets its own message, and the student is taken to that box.
   if(attachmentsCall('explainPending',area.slot)===true)return {msg:`Tell us why you can't provide ${DOC_TEXT[area.slot]}, or choose a file.`};
   // The "inside a file" box is only on offer while another row has a file, so the message mentions it only then.
   const required=['essay','recommendation','school',...(data.fafsa_submitted==='Yes'?['fafsa']:[])],offered=attachmentsCall('insideOffered',area.slot),inside=typeof offered==='boolean'?offered:missing.length<required.length;
   // While the row offers it, the message also names the way to explain a document the student cannot provide.
   const canExplain=attachmentsCall('explainOffered',area.slot)===true;
   return {msg:`Upload ${DOC_TEXT[area.slot]}${inside?', or check the box if it is inside a file you already added':''}.${canExplain?` If you can't provide it, choose "I can't provide this document" and explain why.`:''}`};}
  default:return t(area.id)||na?null:{msg,target:fieldEl(area.id)};
 }
}
// Every incomplete applicable area in page order (or only the first one).
function findGaps(data,firstOnly=false){
 const found=[];let missing=null;
 for(const area of ALL_AREAS){
  if(area.when&&!area.when(data))continue;
  if(area.kind==='doc'&&!missing)missing=missingSlots(data);
  const problem=areaProblem(area,data,missing);
  if(problem){found.push({area,...problem});if(firstOnly)break;}
 }
 return found;
}
// Inline errors: <p class="field-error" id="err-<areaId>"> right after the area, linked to the focused control.
const shownErrors=new Map();
function userInvalid(el){try{return el.matches(':user-invalid');}catch{return false;}}
function markTarget(info,id,target){
 const errId=`err-${id}`,old=info.target;
 if(old&&old!==target){const ids=(old.getAttribute('aria-describedby')||'').split(/\s+/).filter(x=>x&&x!==errId);if(ids.length)old.setAttribute('aria-describedby',ids.join(' '));else old.removeAttribute('aria-describedby');if(old.dataset.areaError===id){delete old.dataset.areaError;old.setAttribute('aria-invalid',String(userInvalid(old)||old.hasAttribute('data-money')&&!Number.isFinite(cents(old.value))));}}
 info.target=target||null;
 if(target){const ids=(target.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean);if(!ids.includes(errId))ids.push(errId);target.setAttribute('aria-describedby',ids.join(' '));target.setAttribute('aria-invalid','true');target.dataset.areaError=id;}
}
function showAreaError(gap){
 const {area}=gap;clearAreaError(area.id);
 if(area.kind==='photo'&&typeof window.FCGCPhoto?.setError==='function'){try{window.FCGCPhoto.setError(gap.msg);}catch{}shownErrors.set(area.id,{external:true,msg:gap.msg});return;}
 if(area.kind==='doc'&&typeof window.FCGCAttachments?.setSlotError==='function'){attachmentsCall('setSlotError',area.slot,gap.msg);shownErrors.set(area.id,{external:true,msg:gap.msg});return;}
 let anchor=null,target=gap.target||null;
 if(area.kind==='photo')anchor=target=document.getElementById('applicantPhoto');
 else if(area.kind==='doc')anchor=target=document.querySelector('#documentSlots input[type=file],#supportingFiles')||document.getElementById('uploadDocuments');
 else anchor=areaContainer(area);
 if(!anchor)return;
 const single=SINGLE_KINDS.includes(area.kind),p=document.createElement('p');p.className=single?'field-error':'field-error full';p.id=`err-${area.id}`;p.textContent=gap.msg;anchor.after(p);
 const box=area.kind==='photo'||area.kind==='doc'?null:single?anchor.closest('.field')||null:anchor;box?.classList.add('is-incomplete');
 const info={p,box,msg:gap.msg,target:null};markTarget(info,area.id,target&&target.matches?.('input,textarea,select,button')?target:null);shownErrors.set(area.id,info);
}
function clearAreaError(id){
 const info=shownErrors.get(id);if(!info)return;shownErrors.delete(id);
 if(info.external){if(id==='photo'){try{window.FCGCPhoto?.setError?.('');}catch{}}else{const area=FINAL_AREAS.find(a=>a.id===id);if(area)attachmentsCall('setSlotError',area.slot,'');}return;}
 info.p?.remove();info.box?.classList.remove('is-incomplete');markTarget(info,id,null);
}
// An inline error disappears as soon as its area is complete (or no longer applies). Nothing the student typed is changed.
function refreshErrors(data){
 if(!shownErrors.size)return;data=data||values();let missing=null;
 for(const id of [...shownErrors.keys()]){
  const area=ALL_AREAS.find(a=>a.id===id),info=shownErrors.get(id);
  if(!area||area.when&&!area.when(data)){clearAreaError(id);continue;}
  if(area.kind==='doc'&&!missing)missing=missingSlots(data);
  const problem=areaProblem(area,data,missing);
  if(!problem){clearAreaError(id);continue;}
  if(problem.msg!==info.msg){info.msg=problem.msg;if(info.p)info.p.textContent=problem.msg;else if(area.kind==='doc')attachmentsCall('setSlotError',area.slot,problem.msg);else if(area.kind==='photo'){try{window.FCGCPhoto?.setError?.(problem.msg);}catch{}}}
  if(info.p&&problem.target&&problem.target!==info.target)markTarget(info,id,problem.target);
 }
}
function focusGap(gap){
 const smooth=!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 if(gap.area.kind==='photo'&&typeof window.FCGCPhoto?.focus==='function'){try{window.FCGCPhoto.focus();return;}catch{}}
 if(gap.area.kind==='doc'&&attachmentsCall('focusSlot',gap.area.slot))return;
 const info=shownErrors.get(gap.area.id),target=info?.target||gap.target||(gap.area.kind==='photo'?document.getElementById('uploadPhoto'):gap.area.kind==='doc'?document.getElementById('uploadDocuments'):null);
 if(!target)return;
 target.scrollIntoView({behavior:smooth?'smooth':'auto',block:'center'});
 try{target.focus({preventScroll:true});}catch{}
}
const INCOMPLETE_MESSAGE='Form incomplete. Taking you to the first item that needs an answer.';
function jumpToFirstGap(){const gap=findGaps(values(),true)[0];if(!gap)return false;showAreaError(gap);focusGap(gap);jumped();return true;}
function ensureComplete(){if(jumpToFirstGap())throw new Error(INCOMPLETE_MESSAGE);}
// A character the PDF cannot print: pdf.js names the answer in err.field (and the character in err.character).
// The message also appears at that answer, and the student is taken there. It disappears with the next change.
let printProblem=null;
function clearPrintProblem(){
 if(!printProblem)return;const {p,target}=printProblem;printProblem=null;p.remove();
 const ids=(target.getAttribute('aria-describedby')||'').split(/\s+/).filter(x=>x&&x!=='err-print');
 if(ids.length)target.setAttribute('aria-describedby',ids.join(' '));else target.removeAttribute('aria-describedby');
 if(target.matches('input,textarea')&&!target.dataset.areaError)target.setAttribute('aria-invalid',String(userInvalid(target)));
}
function printProblemTarget(err){
 const name=typeof err?.field==='string'?err.field:'',ch=typeof err?.character==='string'?err.character:'';if(!name)return null;
 const has=el=>typeof el?.value==='string'&&(!ch||el.value.normalize('NFC').includes(ch));
 if(name.startsWith('signatures.'))return document.querySelector(`[data-sign="${name.slice(11)}"]`);
 // A printed "N/A:" explanation can sit in another field of its area, so the box that really holds the character wins.
 const anywhere=()=>ch?[...form.querySelectorAll('input[type=text],textarea')].find(has)||null:null;
 const group=form.querySelector(`[data-bullets="${name}"],[data-jobs="${name}"],[data-tests="${name}"]`);
 if(group){const inputs=[...group.querySelectorAll('input')];return inputs.find(el=>ch&&has(el))||anywhere()||inputs[0]||null;}
 const el=fieldEl(name),usable=el&&el.matches?.('input,textarea')&&el.type!=='hidden';
 return usable&&has(el)?el:anywhere()||(usable?el:null);
}
function showPrintProblem(err){
 clearPrintProblem();if(!err?.field||submitted)return;
 syncNaPanels();const target=printProblemTarget(err);if(!target)return;
 const p=document.createElement('p');p.className='field-error';p.id='err-print';p.textContent=err.message;
 (target.closest('.bullet-row,.test-row,.job-row')||target).after(p);
 const ids=(target.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean);if(!ids.includes('err-print'))ids.push('err-print');target.setAttribute('aria-describedby',ids.join(' '));
 if(target.matches('input,textarea'))target.setAttribute('aria-invalid','true');
 printProblem={p,target};
 const smooth=!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 target.scrollIntoView({behavior:smooth?'smooth':'auto',block:'center'});
 try{target.focus({preventScroll:true});}catch{}
}
// A packet over the page or size limit is fixed in Step 2: the message appears at the top of the documents card, which takes focus, and the
// status beside the pressed button points there. It goes away with the next change to the answers, photo or documents.
const PACKET_LIMIT=/^(?:Your completed packet would (?:have|be) |The completed packet may contain up to )/;
function clearPacketProblem(){const p=document.getElementById('packetLimitError');if(p&&!p.hidden){p.hidden=true;p.textContent='';}}
function showProblem(err,note){showPrintProblem(err);const msg=String(err?.message||''),card=document.getElementById('uploadDocuments');if(submitted||!card||!PACKET_LIMIT.test(msg))return;const p=document.getElementById('packetLimitError');if(p){p.textContent=msg;p.hidden=false;if(note)note.textContent='See the message at the top of Step 2.';}const smooth=!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;card.scrollIntoView({behavior:smooth?'smooth':'auto',block:'start'});try{card.focus({preventScroll:true});}catch{}}
// The signatures Submit requires: the student's always, and a parent's or guardian's when the applicant is under 18.
function unsignedRole(data){if(!signatures.student)return 'student';return Number(String(data?.age??'').trim())<18&&!signatures.parent?'parent':null;}
// What moves under the pointer: “Fix my form”, “Go to signatures”, Submit's signature refusals and the jump to the first unanswered item
// scroll the page; “Continue to the application”, the banner catching up after a restore, Clear, the auto-save box and the signature dialog
// opening or closing change it. Then presses in the application and the signature dialog are ignored, except on keep, the control just pressed, which has its own wait (see the click guard), so the second tap
// of a double tap does not act on what moved there: any press for ms (after a jump, until JUMP_MS after the page stops scrolling) and, with
// tap, within TAP_MS the second click of a double-click and the first touch (a phone's slow second tap; a retry after it works). Keys work after ms.
const JUMP_MS=600,TAP_MS=1200;let jumpAt=-Infinity,jumpUntil=0,jumpScroll=false,jumpKeep=null,tapAt=-Infinity;
const jumped=({ms=JUMP_MS,tap=true,scroll=true,keep=null}={})=>{const now=performance.now();jumpAt=tap?now:-Infinity;jumpUntil=now+ms;jumpScroll=scroll;jumpKeep=keep;};
window.addEventListener('scroll',()=>{const now=performance.now();if(jumpScroll&&now<jumpUntil)jumpUntil=now+JUMP_MS;},{passive:true});
document.addEventListener('pointerdown',e=>{const now=performance.now();tapAt=e.pointerType!=='mouse'&&now-jumpAt<TAP_MS?now:-Infinity;if(tapAt===now)jumpAt=-Infinity;},true);
function focusSignature(role){const button=document.querySelector(`[data-sign="${role}"]`);if(!button)return;const smooth=!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;button.scrollIntoView({behavior:smooth?'smooth':'auto',block:'center'});try{button.focus({preventScroll:true});}catch{}jumped();}
// Small summary above Review and Download: refreshed after typing stops for 150 ms.
let summaryTimer=0;
function scheduleSummary(){clearTimeout(summaryTimer);summaryTimer=setTimeout(()=>{renderSummary();renderBanner();},150);}
function renderSummary(){
 const box=document.getElementById('formCompleteness');if(!box)return;
 if(coverAcknowledged&&box.hidden)box.hidden=false;
 const data=values(),found=findGaps(data),complete=!found.length,unsigned=complete?unsignedRole(data):null,done=complete&&!unsigned,title=document.getElementById('completenessTitle'),list=document.getElementById('completenessList'),fix=document.getElementById('fixMyForm');
 const grouped=[];for(const gap of found){const section=gap.area.section==='final'?'Final steps':`Section ${gap.area.section}`;let entry=grouped.find(g=>g.section===section);if(!entry){entry={section,labels:[]};grouped.push(entry);}entry.labels.push(gap.area.label);}
 // Eight gaps or fewer: every short label, separated by " · " (labels may contain commas). More: only the sections with gaps and their counts.
 // Every answer filled in but a signature that Submit requires is missing: "Answers complete", whose signature is missing, and the button goes to the signatures.
 const titleText=done?'Form complete. Every required answer is filled in.':complete?'Answers complete':`Form incomplete in ${found.length} ${found.length===1?'area':'areas'}`,listText=complete?(unsigned==='parent'?'A parent or guardian must sign before you submit.':unsigned?'Sign your application before you submit.':''):found.length>8?grouped.map(g=>`${g.section} (${g.labels.length})`).join(' · '):grouped.map(g=>`${g.section}: ${g.labels.join(' · ')}`).join(' · ');
 box.classList.toggle('is-complete',done);
 if(title&&title.textContent!==titleText)title.textContent=titleText;
 if(list){if(list.textContent!==listText)list.textContent=listText;list.hidden=done;}
 if(fix){fix.hidden=done;const label=unsigned?'Go to signatures':'Fix my form';if(fix.textContent!==label)fix.textContent=label;}
}
// The count is read aloud only while the summary is on screen, not after every answer far above it. The text itself always stays current.
{const box=document.getElementById('formCompleteness'),title=document.getElementById('completenessTitle');if(box&&title&&typeof IntersectionObserver==='function'){title.setAttribute('aria-live','off');new IntersectionObserver(entries=>{for(const entry of entries)title.setAttribute('aria-live',entry.isIntersecting?'polite':'off');}).observe(box);}}
// Typed signatures are saved as script ink (transparent PNG) so the card and the printed PDF show handwriting.
async function typedSignatureImage(name){
 try{if(document.fonts?.ready)await document.fonts.ready;}catch{}
 const c=document.createElement('canvas');c.width=720;c.height=180;const g=c.getContext('2d');if(!g)return null;
 const stack='"Segoe Script","Snell Roundhand","Brush Script MT","Lucida Handwriting",cursive';let size=84,m;
 for(;;){g.font=`${size}px ${stack}`;m=g.measureText(name);const h=(m.actualBoundingBoxAscent||size*.8)+(m.actualBoundingBoxDescent||size*.3);if(m.width<=680&&h<=168||size<=18)break;size-=2;}
 const ascent=m.actualBoundingBoxAscent||size*.8,descent=m.actualBoundingBoxDescent||size*.3;
 g.fillStyle='#172938';g.textAlign='center';g.textBaseline='alphabetic';g.fillText(name,360,(180-(ascent+descent))/2+ascent,680);
 const url=c.toDataURL('image/png');return /^data:image\/png;base64,/.test(url)&&url.length<250000?url:null;
}

let dirty=false,prepared=null,currentUrl=null,submitted=false,submitting=false,answerRevision=0;
function updateSubmitState(){document.getElementById('submitApplication').disabled=submitted||submitting||!config.canSubmit||!document.getElementById('submissionConsent').checked;}
document.getElementById('submissionConsent').addEventListener('change',updateSubmitState);
// After a submission the form locks. When saved progress of another applicant stays in this browser, "Clear saved progress" stays available
// and the returned sentence (added to the submission message) says whose it is.
function lockSubmitted(){submitted=true;disarmClear();const left=clearSubmitted();form.querySelectorAll('input,textarea,select,button').forEach(el=>el.disabled=true);document.querySelectorAll('[data-sign],[data-remove-sign]').forEach(el=>el.disabled=true);for(const id of ['confirmationEmail','applicantPhoto','clearPhoto','supportingFiles','clearAttachments','saveDraft','loadDraft','restoreProgress','rememberProgress','forgetProgress','submissionConsent','reviewCover','reviewApplication','fixMyForm']){const el=document.getElementById(id);if(el)el.disabled=true;}document.getElementById('forgetProgress').disabled=!left.length;document.querySelectorAll('#restoreEarlierList button').forEach(el=>el.disabled=true);attachmentsCall('disableAll');const rb=document.getElementById('restoreBanner');if(rb)rb.hidden=true;document.getElementById('submitApplication').disabled=true;document.getElementById('submitApplication').textContent='Submitted';return left.length?` ${keptText(left)} On a shared computer, use “Clear saved progress” near the top of this page.`:'';}
const draftKey=`fcgc-progress-${year}`,copiesKey=`${draftKey}-copies`,status=document.getElementById('draftStatus'),restoreBanner=document.getElementById('restoreBanner'),restoreSummary=document.getElementById('restoreSummary');
// Saved progress is this browser's auto-save plus up to ten earlier copies, newest first. Answers that a save or a restore would replace
// (a draft saved by another visit or tab, or the answers on this page) become an earlier copy first; past ten, one copy goes (see withCopy).
// A draft found when the page opens stays offered until it is restored or cleared, so typing before Restore never loses it on this page.
const sessionId=globalThis.crypto?.randomUUID?.()||`${Date.now().toString(36)}-${Math.random().toString(36).slice(2,10)}`;
let foundDraft=null,foundPending=false,otherTab=false,restoredExtras={},restoring=null,saveFailed=false,lastSaved=null,keptCount=0,replaceConfirm='',replaceWhy='',replaceNote='',copyRows=[],copyRowsKey='',armedAt=0;
let holding=false,heldRender=false,clearArmed=false,clearAt=-Infinity,toggledAt=-Infinity,clearNote='',clearNoteShort='';
// Double taps and double-clicks are told apart by time (a phone reports a slow second tap as a new one): the banner holds still for
// FREEZE_MS after a restore; Clear, the auto-save box and each “Yes” wait CONFIRM_MS between presses.
const FREEZE_MS=1500,CONFIRM_MS=1000;
const CLEARED_TEXT='Saved progress cleared from this browser. Your currently open answers remain on screen until you close this tab.',EMPTY_TEXT='No saved progress is stored in this browser.',OFF_TEXT='Browser auto-save is off and cleared. Open “Switching computers” below if you want to download a backup file.',OFF_EMPTY_TEXT=OFF_TEXT.replace(' and cleared','');
const OTHER_TAB='This application is also open in another tab. Work in one tab only so your saved answers are not replaced.',SAVED_TEXT='✓ Progress saved automatically in this browser (stays on this device until submitted or cleared).',BLOCKED_TEXT='This browser blocked automatic saving (for example, Private/Incognito mode). Open “Switching computers” below to download a backup file instead.';
const FULL_TEXT='This browser’s storage for this website is full, so your answers are not being saved automatically. Open “Switching computers” below to download a backup file instead.',RESTORED_TEXT='Saved progress restored. Review your answers and re-select your photo and supporting documents before submitting.';
// A restore has to be chosen twice when it would clear the chosen photo and documents, or replace answers on this page that cannot be kept.
const REPLACE_TEXT='This browser could not keep a copy of the answers on this page, so restoring replaces them. Press “Yes, restore” to continue, or download a backup file first.',FILE_REPLACE_TEXT='This browser could not keep a copy of the answers on this page, so opening this backup file replaces them. Open the same file again to continue, or download a backup file first.',FILE_OFF_TEXT='Auto-save is off, so the answers on this page are not kept in this browser. Opening this backup file replaces them. Open the same file again to continue, or download a backup file first.';
// Copies are compared by their answers only: the save time, the date line and empty answers do not count.
const blankValue=v=>v==null||v===false||(typeof v==='string'?!v.trim():Array.isArray(v)?v.every(blankValue):typeof v==='object'?Object.values(v).every(blankValue):false);
const canon=v=>Array.isArray(v)?`[${v.filter(x=>!blankValue(x)).map(canon).join(',')}]`:v&&typeof v==='object'?`{${Object.keys(v).sort().filter(k=>!blankValue(v[k])).map(k=>`${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`:JSON.stringify(typeof v==='string'?v.trim():v)??'null';
const keyCache=new WeakMap(),mapCache=new WeakMap();
function normalizedAnswers(d){const a=d&&d.answers;if(!a||typeof a!=='object')return null;try{return FCGCAnswers.normalize(a);}catch{return {...a};}}
function answerKey(d){if(!d||typeof d!=='object')return '';if(!keyCache.has(d)){const a=normalizedAnswers(d);if(a)delete a.application_date;keyCache.set(d,a?canon(a):'');}return keyCache.get(d);}
// A copy's filled-in answers besides the date line and confirmation email; inside(a,b) when b has all of a's. The count (saved work has at
// least one) leaves out flags that repeat the chosen club relationship and the second record (_structured_) of job lists and test scores.
function answerMap(d){if(!d||typeof d!=='object')return new Map();if(!mapCache.has(d)){const a=normalizedAnswers(d)||{};mapCache.set(d,new Map(Object.keys(a).filter(k=>k!=='application_date'&&k!=='confirmation_email'&&!blankValue(a[k])).map(k=>[k,canon(a[k])])));}return mapCache.get(d);}
const inside=(a,b)=>{const m=answerMap(b);return [...answerMap(a)].every(([k,v])=>m.get(k)===v);},sameAnswers=(a,b)=>answerKey(a)===answerKey(b),hasAnswers=d=>answerCount(d)>0,RELATIONSHIP_FLAGS=['relationship_employee','relationship_child_of_employee','relationship_caddie'];
function answerCount(d){const map=answerMap(d),rel=map.get('club_relationship'),chosen=['employee','child','both','caddie'].some(c=>rel===canon(c));return [...map.keys()].filter(k=>!k.startsWith('_structured_')&&!(chosen&&RELATIONSHIP_FLAGS.includes(k))).length;}
const validDraft=d=>!!d&&typeof d==='object'&&!!d.answers&&typeof d.answers==='object';
function readDraft(){try{const d=JSON.parse(localStorage.getItem(draftKey)||'null');return validDraft(d)?d:null;}catch{return null;}}
function readCopies(){try{const list=JSON.parse(localStorage.getItem(copiesKey)||'[]');return Array.isArray(list)?list.filter(validDraft):[];}catch{return [];}}
const savedWhen=(d,seconds)=>d&&d.savedAt&&Number.isFinite(Date.parse(d.savedAt))?new Date(d.savedAt).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',...(seconds?{second:'2-digit'}:{})}):'';
const savedTime=d=>{const t=Date.parse(d&&d.savedAt);return Number.isFinite(t)?t:-Infinity;};
// o makes copy c redundant: o has all of c's answers and only those, or is at least as new, or c is a fragment (two answers or fewer).
const covers=(o,c)=>inside(c,o)&&(inside(o,c)||savedTime(o)>=savedTime(c)||answerCount(c)<=2);
// Whose copy it is: the applicant name, compared without case or extra spaces.
const fullName=d=>{const n=d&&d.answers&&d.answers.applicant_name;return typeof n==='string'?n.trim().replace(/\s+/g,' '):'';};
const applicantOf=d=>fullName(d).toLocaleLowerCase(),firstNameOf=d=>applicantOf(d).split(' ')[0],sameApplicant=(a,b)=>!!applicantOf(a)&&applicantOf(a)===applicantOf(b);
// Among copies that can go, the one with the fewest answers (the oldest of a tie).
function fewestAnswers(list){let at=0;for(let i=1;i<list.length;i++){const a=answerCount(list[i]),b=answerCount(list[at]);if(a<b||a===b&&savedTime(list[i])<savedTime(list[at]))at=i;}return at;}
// Saved progress of the applicant whose answers are given: the same answers or the same name. A copy without a name that has at most two
// answers (typed before Restore, for example) is a stray.
const ownedBy=page=>d=>sameAnswers(d,page)||sameApplicant(d,page);
const strayCopy=d=>!applicantOf(d)&&answerCount(d)<=2;
// One entry: the same answers or tab, or for drafts of a tab opened before this update (no session), of the same applicant and kept by the
// same tab or, after this tab reloads, where one has filled in every field the other has (that tab continuing). Drafts without a name are
// one entry only when the newer has every answer of the older, so two students' drafts are never merged and no answer is lost.
const fieldsIn=(a,b)=>{const m=answerMap(b);return [...answerMap(a).keys()].every(k=>m.has(k));};
// Drafts without a name or session, from tabs opened before this update, that one tab kept or where one has filled in every field the other
// has (that tab continuing): past ten, the older of them goes before another applicant's only copy (see withCopy).
const twins=(a,b)=>!a.session&&!b.session&&!!a.archivedBy&&!!b.archivedBy&&!applicantOf(a)&&!applicantOf(b)&&(a.archivedBy===b.archivedBy||fieldsIn(a,b)||fieldsIn(b,a));
const sameEntry=copy=>e=>sameAnswers(e,copy)||(copy.session?e.session===copy.session:!!copy.archivedBy&&!e.session&&!!e.archivedBy&&(applicantOf(copy)?applicantOf(e)===applicantOf(copy)&&(e.archivedBy===copy.archivedBy||fieldsIn(e,copy)||fieldsIn(copy,e)):!applicantOf(e)&&(savedTime(e)<=savedTime(copy)?inside(e,copy):inside(copy,e))));
// A new copy replaces its entry (the newer of them stays). Newest first, ten at most. Past ten, never the new copy: the oldest copy another
// copy makes redundant (see covers) goes first, then the oldest stray, then the oldest copy of an applicant who has a newer one (or of a tab
// opened before this update, see twins), then the oldest.
function withCopy(list,copy){
 if(!hasAnswers(copy))return list;
 const same=sameEntry(copy),keep=list.filter(same).reduce((w,e)=>savedTime(e)>savedTime(w)?e:w,copy);
 const next=[keep,...list.filter(e=>!same(e))].sort((a,b)=>savedTime(b)-savedTime(a)||0);
 while(next.length>10){
  const may=next.filter(e=>e!==keep),pool=[may.filter(e=>next.some(o=>o!==e&&covers(o,e))),may.filter(strayCopy),may.filter(e=>next.find(o=>applicantOf(e)?applicantOf(o)===applicantOf(e):o===e||twins(o,e))!==e),may].find(p=>p.length);
  next.splice(next.indexOf(pool[pool.length-1]),1);
 }
 return next;
}
const quotaError=e=>!!e&&(e.name==='QuotaExceededError'||e.name==='NS_ERROR_DOM_QUOTA_REACHED'||e.code===22||e.code===1014);
// Why saving failed: this website's storage in the browser is full, or the browser blocks storage. Both say how to keep the answers instead.
function saveProblem(e){let used=0;try{if(quotaError(e))for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i)||'';used+=k.length+(localStorage.getItem(k)||'').length;}}catch{}return used>100000?FULL_TEXT:BLOCKED_TEXT;}
// Out of room: another copy with the fewest answers goes (never the one being kept) and the save is tried once more.
// False when the copies could not be saved.
function writeCopies(list,adding){
 const mine=adding?sameEntry(adding):()=>false;
 for(let tries=0;;tries++){
  try{if(list.length)localStorage.setItem(copiesKey,JSON.stringify(list));else localStorage.removeItem(copiesKey);return true;}
  catch(e){const others=list.filter(c=>!mine(c));if(tries||!others.length||!quotaError(e)){status.textContent=saveProblem(e);return false;}const drop=others[fewestAnswers(others)];list=list.filter(c=>c!==drop);}
 }
}
const archive=copy=>!hasAnswers(copy)||writeCopies(withCopy(readCopies(),copy),copy);
function clearSaved(){let had=false;try{had=localStorage.getItem(draftKey)!=null||localStorage.getItem(copiesKey)!=null;localStorage.removeItem(draftKey);localStorage.removeItem(copiesKey);}catch{}lastSaved=null;foundPending=false;replaceConfirm='';return had;}
// After a submission the submitted applicant's saved progress leaves this browser: the current draft when this tab saved it or it is theirs,
// every copy with their answers or name and every stray. Anyone else's stays and is returned. If the copies cannot be sorted out, all goes.
function clearSubmitted(){
 const sent=draft(),mine=ownedBy(sent),theirs=d=>mine(d)||strayCopy(d);
 let left=[];
 try{
  const raw=localStorage.getItem(draftKey);let cur=null;try{cur=JSON.parse(raw);}catch{}
  if(raw!=null&&(raw===lastSaved||!validDraft(cur)||!hasAnswers(cur)||theirs(cur)))localStorage.removeItem(draftKey);else if(raw!=null)left.push(cur);
  const others=readCopies().filter(c=>hasAnswers(c)&&!theirs(c));
  if(others.length)localStorage.setItem(copiesKey,JSON.stringify(others));else localStorage.removeItem(copiesKey);
  left.push(...others);
 }catch{clearSaved();left=[];}
 lastSaved=null;foundPending=false;replaceConfirm='';
 return left;
}
// The name shown for each copy: the applicant's first name, or the full name when another copy shown or the page's applicant (also) has the
// same first name.
function shownNames(list,also=[]){const all=[...list,...also];return list.map(d=>{const name=all.some(o=>firstNameOf(o)===firstNameOf(d)&&applicantOf(o)!==applicantOf(d))?fullName(d):fullName(d).split(' ')[0];return name.length>40?`${name.slice(0,39)}…`:name;});}
const answersText=n=>`${n}\u00a0${n===1?'answer':'answers'}`;
// The banner: the found draft while it is offered (listed as a row instead when it has two answers or fewer and a copy has more), then the
// other saved progress, newest first, leaving out a copy whose answers this page has or that the offered draft or another copy listed makes
// redundant (see covers).
function renderBanner(){
 if(!restoreBanner)return;
 if(holding){heldRender=true;return;}
 const el=id=>document.getElementById(id),pending=!submitted&&foundPending&&hasAnswers(foundDraft),page=submitted?null:draft(),n=answerCount(foundDraft);
 const saved=submitted?[]:readCopies().filter(c=>hasAnswers(c)&&!(pending&&sameAnswers(c,foundDraft))&&!inside(c,page)),offered=pending&&!(n<=2&&saved.some(c=>answerCount(c)>n));
 const all=[...(pending&&!offered&&!inside(foundDraft,page)?[foundDraft]:[]),...saved.filter(c=>!(offered&&covers(foundDraft,c)))],copies=all.filter((c,i)=>!all.some((o,j)=>j!==i&&covers(o,c)&&(j<i||!inside(o,c))));
 const foundRow=el('restoreFoundRow'),foundButton=el('restoreProgress'),list=el('restoreEarlierList'),items=el('restoreEarlierItems'),warn=el('restoreWarning');
 const names=shownNames(offered?[foundDraft,...copies]:copies,[page]),foundName=offered?names.shift():'';
 if(foundRow)foundRow.hidden=!offered;
 if(offered&&restoreSummary)restoreSummary.textContent=`Saved progress was found in this browser: ${[foundName,savedWhen(foundDraft)||'Date unknown',answersText(n)].filter(Boolean).join(' · ')}`;
 if(foundButton)foundButton.textContent=replaceConfirm==='found'?'Yes, restore':'Restore saved progress';
 const rows=copies.map((copy,i)=>({copy,key:answerKey(copy),who:names[i],when:savedWhen(copy),count:answerCount(copy)}));
 // Rows that would read the same are told apart by the seconds of their save time, then by their place in the list.
 const alike=(r,f)=>rows.some(o=>o!==r&&f(o)===f(r)),label=r=>`${r.who}|${r.when}|${r.count}`;
 rows.filter(r=>alike(r,label)).forEach(r=>{r.when=savedWhen(r.copy,true);});
 for(const [i,r] of rows.entries()){
  const place=alike(r,label)?`copy ${i+1} of ${rows.length}`:'';
  r.text=[r.who,r.when||'Date unknown',answersText(r.count),place].filter(Boolean).join(' · ');
  // The button name: whose copy and when, with the answer count when another copy of theirs was saved at the same time.
  r.from=`${r.who?`for ${r.who} `:''}${r.when?`from ${r.when}`:'(date unknown)'}${alike(r,o=>`${o.who}|${o.when}`)?`, ${answersText(r.count)}`:''}${place?`, ${place}`:''}`;
 }
 const rowsKey=JSON.stringify(rows.map(r=>[r.key,r.text,r.from]));
 // Rows are rebuilt only when the copies change, so a focused button stays put. Saved text goes in with textContent, never as markup.
 if(items&&rowsKey!==copyRowsKey){
  copyRowsKey=rowsKey;
  copyRows=rows.map(r=>{
   const item=document.createElement('li'),text=document.createElement('span'),button=document.createElement('button');
   item.className='restore-copy';text.textContent=r.text;button.type='button';button.className='secondary';
   button.addEventListener('click',()=>restoreFromBanner(r.copy,`copy:${r.key}`,button));
   item.append(text,button);return {item,button,key:r.key,from:r.from};
  });
  items.replaceChildren(...copyRows.map(r=>r.item));
 }
 for(const r of copyRows){const armed=replaceConfirm===`copy:${r.key}`,label=armed?'Yes, restore':'Restore earlier copy';if(r.button.textContent!==label)r.button.textContent=label;r.button.setAttribute('aria-label',`${armed?'Yes, restore the earlier copy':'Restore earlier copy'} ${r.from}`);r.button.disabled=submitted;}
 if(list)list.hidden=!rows.length;
 const warning=submitted?'':replaceConfirm&&!replaceConfirm.startsWith('file:')?replaceNote:otherTab&&el('rememberProgress').checked?OTHER_TAB:'';
 if(warn&&warn.textContent!==warning)warn.textContent=warning;
 restoreBanner.hidden=!(offered||rows.length||warning);
}
// The photo and supporting documents chosen on this page, which a restore clears ('' when none are chosen).
function chosenUploads(){const photo=!!window.FCGCPhoto?.getPreparedPhoto?.(),docs=!!document.querySelector('.doc-chip');return photo&&docs?'the photo and supporting documents':photo?'the photo':docs?'the supporting documents':'';}
// What a restore that waits to be chosen again would do: clear the chosen photo and documents ('files'), replace answers on this page that
// this browser cannot keep ('answers'), or both.
function replaceText(file,useStorage,why,uploads){
 const act=file?'Opening this backup file':'Restoring',again=file?'Open the same file again to continue':'Press “Yes, restore” to continue',files=why.includes('files')?uploads:'';
 if(!files)return file?(useStorage?FILE_REPLACE_TEXT:FILE_OFF_TEXT):REPLACE_TEXT;
 if(!why.includes('answers'))return `${act} clears ${files} you chose. ${again}, then choose ${files==='the photo'?'it':'them'} again.`;
 return `${file&&!useStorage?'Auto-save is off, so the answers on this page are not kept in this browser.':'This browser could not keep a copy of the answers on this page.'} ${act} replaces them and clears ${files} you chose. ${again}, or download a backup file first.`;
}
// A backup file is confirmed by opening it again, next to the file button; the banner buttons change to "Yes, restore".
function armRestore(source,why,useStorage,uploads){replaceConfirm=source;replaceWhy=why;armedAt=performance.now();replaceNote=replaceText(source.startsWith('file:'),useStorage,why,uploads);if(source.startsWith('file:'))status.textContent=replaceNote;renderBanner();}
// Restore the found draft, an earlier copy or a backup file. The answers on this page are kept as an earlier copy first and the restored
// copy leaves the list. The same restore has to be chosen twice when it clears a chosen photo or documents, and again when this browser
// cannot keep the page's answers. Returns 'restored', 'armed' (waiting to be chosen again) or '' (nothing happened).
function restoreFrom(incoming,source){
 if(submitted)return '';
 const problem=draftProblem(incoming);if(problem){status.textContent=problem;return '';}
 if(replaceConfirm===source&&!source.startsWith('file:')&&performance.now()-armedAt<CONFIRM_MS)return '';
 disarmClear();
 const autosave=document.getElementById('rememberProgress'),useStorage=!source.startsWith('file:')||autosave.checked;
 const page=draft(),keep=hasAnswers(page)&&!sameAnswers(page,incoming),uploads=chosenUploads(),armed=replaceConfirm===source?replaceWhy:'';
 // With auto-save off, a backup file cannot keep the answers on this page either, so the one confirmation covers both.
 if(uploads&&!armed.includes('files')){armRestore(source,keep&&!useStorage?'files answers':'files',useStorage,uploads);return 'armed';}
 let kept=!keep,removed=false;
 if(useStorage){
  const all=readCopies(),rest=all.filter(c=>!sameAnswers(c,incoming)),copy=keep?{...page,session:`${sessionId}.${++keptCount}`}:null;
  if((copy||rest.length<all.length)&&writeCopies(copy?withCopy(rest,copy):rest,copy)){kept=true;removed=rest.length<all.length;}
 }
 if(!kept&&!armed.includes('answers')){armRestore(source,uploads?'files answers':'answers',useStorage,uploads);return 'armed';}
 const pending=foundPending;replaceConfirm='';
 if(useStorage)autosave.checked=true;
 if(foundPending&&(source==='found'||sameAnswers(incoming,foundDraft)))foundPending=false;
 restoring=incoming;saveFailed=false;
 let done=true;
 try{restore(incoming);}catch(e){done=false;foundPending=pending;saveFailed=true;status.textContent=e.message;}
 restoring=null;
 // If the restored copy left the list but could not be saved as the current progress, it goes back into the list.
 if(saveFailed&&removed)archive(incoming);
 renderBanner();
 return done?'restored':'';
}
// After a restore the banner holds still for FREEZE_MS, the pressed button inactive in place reading “Restored”. Then it catches up (rows
// may move under the pointer, so presses in the application wait JUMP_MS), and focus, if lost, goes back to the button or, when the button
// is gone, to the heading above the banner.
function restoreFromBanner(incoming,source,button){
 if(holding)return;
 holding=true;let result='';
 try{result=restoreFrom(incoming,source);}finally{if(result!=='restored')releaseBanner();}
 if(result!=='restored')return;
 Object.assign(button.style,{width:`${button.offsetWidth}px`,height:`${button.offsetHeight}px`});button.disabled=true;button.textContent='Restored';button.removeAttribute('aria-label');
 setTimeout(()=>{const lost=[null,document.body,button].includes(document.activeElement);button.style.width=button.style.height='';button.disabled=submitted;releaseBanner();jumped({tap:false,scroll:false});if(lost){if(button.isConnected&&button.offsetParent)button.focus();else focusHeading();}},FREEZE_MS);
}
function releaseBanner(){holding=false;if(heldRender){heldRender=false;renderBanner();}}
function focusHeading(){const h=document.getElementById('workflowStartHeading');if(!h)return;h.focus({preventScroll:true});const r=h.getBoundingClientRect();if(r.top<0||r.bottom>innerHeight)try{h.scrollIntoView({block:'nearest',behavior:'instant'});}catch{h.scrollIntoView(true);}}
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}
// Answers from a restored draft that this form no longer has ride along in later saves (they are never printed).
function draft(){return {schema:'fcgc-application-v2',year,answers:{...restoredExtras,...values()},savedAt:new Date().toISOString(),session:sessionId};}
// Auto-save. A stored draft saved by another visit or tab becomes an earlier copy before it is replaced; if it cannot be kept, it is not replaced.
function remember(){
 if(submitted||!document.getElementById('rememberProgress').checked)return;
 saveFailed=false;
 let before;
 try{
  const next=draft(),raw=localStorage.getItem(draftKey);
  if(raw&&raw!==lastSaved){let stored=null;try{stored=JSON.parse(raw);}catch{}if(validDraft(stored)&&stored.session!==sessionId&&hasAnswers(stored)&&!sameAnswers(stored,next)&&!(restoring&&sameAnswers(stored,restoring))){before=localStorage.getItem(copiesKey);if(!archive(stored.session?stored:{...stored,archivedBy:sessionId})){saveFailed=true;return;}}}
  const json=JSON.stringify(next);localStorage.setItem(draftKey,json);lastSaved=json;
  status.textContent=otherTab?OTHER_TAB:SAVED_TEXT;
 }catch(e){
  // The stored draft was not replaced, so the copies go back to how they were: no copy is dropped for a save that did not happen.
  if(before!==undefined)try{if(before==null)localStorage.removeItem(copiesKey);else localStorage.setItem(copiesKey,before);}catch{}
  saveFailed=true;status.textContent=saveProblem(e);
 }
}
// Answers or documents changed: a prepared packet, the review and the consent box are out of date.
function invalidate(){answerRevision++;dirty=true;prepared=null;document.getElementById('reviewStatus').textContent='';document.getElementById('submissionConsent').checked=false;updateSubmitState();document.getElementById('downloadReady').hidden=true;document.getElementById('downloadStatus').textContent='';document.getElementById('submitStatus').textContent='';}
function changed(){if(submitted)return;invalidate();disarmClear();remember();if(replaceConfirm){replaceConfirm='';renderBanner();}clearPrintProblem();clearPacketProblem();scheduleSummary();}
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
// A GPA box (high school GPA and the GPA column of the term table) keeps exactly what the student types: nothing here reformats, rounds, adds up or averages it.
function formatPhoneTyping(raw){let d=String(raw||'').replace(/\D/g,'');if(d.length===11&&d.startsWith('1'))d=d.slice(1);d=d.slice(0,10);if(!d)return '';if(d.length<=3)return d;if(d.length<=6)return `(${d.slice(0,3)}) ${d.slice(3)}`;return `(${d.slice(0,3)}) ${d.slice(3,6)}-${d.slice(6)}`;}
function formatZipTyping(raw){const d=String(raw||'').replace(/\D/g,'').slice(0,9);return d.length>5?`${d.slice(0,5)}-${d.slice(5)}`:d;}
function todayEasternFormatted(){try{const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',month:'2-digit',day:'2-digit',year:'numeric'}).formatToParts(new Date());const map=Object.fromEntries(parts.map(p=>[p.type,p.value]));return `${map.month}/${map.day}/${map.year}`;}catch{const n=new Date();return `${String(n.getMonth()+1).padStart(2,'0')}/${String(n.getDate()).padStart(2,'0')}/${n.getFullYear()}`;}}
if(form.elements.application_date&&!form.elements.application_date.value){form.elements.application_date.value=todayEasternFormatted();}
function formatFieldValue(el,isBlur){
 const kind=el?.dataset?.format;if(!kind)return;
 let f=el.value;
 if(kind==='date')f=isBlur?normalizeDateBlur(el.value):formatDateTyping(el.value);
 else if(kind==='date-or-present')f=isBlur?normalizeDateOrPresentBlur(el.value):formatDateOrPresentTyping(el.value);
 else if(kind==='phone')f=formatPhoneTyping(el.value);
 else if(kind==='zip')f=formatZipTyping(el.value);
 if(el.value!==f){el.value=f;if(isBlur)update();}
}
form.addEventListener('submit',e=>e.preventDefault());
function resetSignaturesForChange(){if(Object.keys(signatures).length){signatures={};renderSignatures();document.getElementById('signatureStatus').textContent='Your answers changed. Please sign again after reviewing them.';}}
form.addEventListener('click',e=>{
 const naToggle=e.target.closest('.na-toggle');
 if(naToggle){
  // Hiding the panel keeps the explanation; it is never cleared for the student.
  const panel=document.getElementById(naToggle.getAttribute('aria-controls'));if(!panel)return;
  const open=panel.hidden;panel.hidden=!open;naToggle.setAttribute('aria-expanded',String(open));if(open)panel.querySelector('input')?.focus();
  return;
 }
 if(e.target.closest('#clearRelationship')){
  for(const radio of form.querySelectorAll('input[name="club_relationship"]'))radio.checked=false;
  for(const name of ['relationship_employee','relationship_child_of_employee','relationship_caddie'])if(form.elements[name])form.elements[name].checked=false;
  resetSignaturesForChange();update();changed();form.querySelector('input[name="club_relationship"]')?.focus();
  return;
 }
 const addBullet=e.target.closest('[data-add-bullet]');
 if(addBullet){
  const name=addBullet.dataset.addBullet,list=form.querySelector(`[data-bullet-list="${name}"]`);
  const count=list?.querySelectorAll('.bullet-row').length||0;
  if(list&&count<15){list.insertAdjacentHTML('beforeend',bulletRowHtml(name,count,'',true));list.lastElementChild?.querySelector('input')?.focus();}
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
  // Focus moves to the row above (or below), or to the list's Add button, so a keyboard user keeps their place.
  const row=rem.closest('.bullet-row,.test-other-row,.job-row'),hasInput=el=>!!el?.querySelector('input');
  let near=row?.previousElementSibling;while(near&&!hasInput(near))near=near.previousElementSibling;
  if(!near){near=row?.nextElementSibling;while(near&&!hasInput(near))near=near.nextElementSibling;}
  const next=near?.querySelector('input')||row?.closest('fieldset')?.querySelector('.add-row-link')||null;
  row?.remove();
  resetSignaturesForChange();
  update();changed();
  try{next?.focus();}catch{}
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
   list.insertAdjacentHTML('beforeend',bulletRowHtml(name,inputs.length,'',true));
   list.lastElementChild?.querySelector('input')?.focus();
  }
 }
});
form.addEventListener('input',e=>{formatFieldValue(e.target,false);if(e.target.matches?.('textarea.compact-grow'))autoGrow(e.target);resetSignaturesForChange();update();changed();});
form.addEventListener('change',e=>{if(e.target.matches?.('select')){resetSignaturesForChange();update();changed();}});
form.addEventListener('blur',e=>{formatFieldValue(e.target,true);},true);
let growFrame=0;window.addEventListener('resize',()=>{cancelAnimationFrame(growFrame);growFrame=requestAnimationFrame(autoGrowAll);});
window.addEventListener('beforeunload',e=>{if(dirty&&!document.getElementById('rememberProgress').checked){e.preventDefault();e.returnValue='';}});
document.getElementById('saveDraft').onclick=()=>{requireCover();const fname=`Fox-Chapel-${year}-Saved-Application.json`;downloadBlob(new Blob([JSON.stringify(draft(),null,2)],{type:'application/json'}),fname);dirty=false;status.textContent=`Saved "${fname}" to your Downloads folder. Do not open it on your computer: when returning on another device, click "Open backup file" and choose "${fname}" from Downloads.`;};
function restoreStructured(answers){
 for(const group of form.querySelectorAll('[data-bullets]')){
  const name=group.dataset.bullets,list=group.querySelector(`[data-bullet-list="${name}"]`);if(!list)continue;
  const ex=BULLET_EXAMPLES[name]||['Item 1','Item 2','Item 3'];
  const items=typeof answers[name]==='string'?answers[name].split(/\r?\n/).map(s=>s.trim().replace(/^[•*-]\s*/,'')).filter(Boolean):[];
  // An older siblings answer was a free-text box: every line becomes a row and no characters are cut.
  const siblings=name==='siblings_names_and_ages',total=Math.max(ex.length,siblings?items.length:Math.min(items.length,15));
  list.innerHTML=Array.from({length:total},(_,i)=>bulletRowHtml(name,i,ex[i]||'',i>=ex.length)).join('');
  const inputs=list.querySelectorAll('[data-bullet-input]');
  items.slice(0,total).forEach((val,i)=>{const row=inputs[i];if(!row)return;if(siblings&&val.length>row.maxLength)row.maxLength=val.length;row.value=siblings?val:val.slice(0,160);});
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
// Why a saved copy or backup file cannot be restored here, or '' when it can.
function draftProblem(data){if(!data||typeof data!=='object')return 'Choose a backup file saved by this application.';const savedYear=data.year||(data.schema==='fcgc-2027-v1'?'2027':null);if(!['fcgc-application-v2','fcgc-2027-v1'].includes(data.schema)||!data.answers||typeof data.answers!=='object')return 'Choose a backup file saved by this application.';return savedYear!==year?`This backup is for ${savedYear}. The current application is for ${year}. Keep the older file for your records.`:'';}
function restore(data){const problem=draftProblem(data);if(problem)throw new Error(problem);const answers=FCGCAnswers.normalize(data.answers),known=formKeys(),extras={};for(const [key,value] of Object.entries(answers))if(!known.has(key)&&key!=='__proto__')extras[key]=value;restoredExtras=extras;for(const el of form.elements){if(!el.name)continue;const v=answers[el.name];if(el.type==='checkbox')el.checked=v===true;else if(el.type==='radio')el.checked=el.value===v;else if(el.tagName==='SELECT')el.value=typeof v==='string'?v.trim().toUpperCase():'';else el.value=typeof v==='string'?v.slice(0,el.maxLength>0?el.maxLength:8000):'';}restoreStructured(answers);form.querySelectorAll('[data-format]').forEach(el=>{if(el.value)formatFieldValue(el,true);});if(form.elements.application_date&&!form.elements.application_date.value){form.elements.application_date.value=todayEasternFormatted();}if(confirmEmailInput){const ce=typeof answers.confirmation_email==='string'?answers.confirmation_email.trim():'';confirmEmailInput.value=ce||form.elements.email?.value||'';confirmEmailCustomized=Boolean(ce&&ce!==(form.elements.email?.value||'').trim());}signatures={};for(const role of ['student','parent']){const sig=answers.signatures?.[role];if(sig&&typeof sig.name==='string'&&sig.name.length<=160&&typeof sig.at==='string'&&Number.isFinite(Date.parse(sig.at))&&(!sig.image||/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(sig.image)&&sig.image.length<250000))signatures[role]=sig;}document.getElementById('clearAttachments')?.click();attachmentsCall('clearAll');if(window.FCGCPhoto?.getPreparedPhoto?.())try{window.FCGCPhoto.clearPhoto();}catch{}syncNaPanels();renderSignatures();update();autoGrowAll();changed();status.textContent=saveFailed&&[BLOCKED_TEXT,FULL_TEXT].includes(status.textContent)?`${RESTORED_TEXT} ${status.textContent}`:RESTORED_TEXT;}
// Every key the current form saves; anything else in a restored draft is passed through untouched.
function formKeys(){const keys=new Set(['confirmation_email','signatures','testApplication','test_scores','_structured_test_scores']);for(const el of form.elements)if(el.name)keys.add(el.name);for(const group of form.querySelectorAll('[data-bullets],[data-jobs]')){const name=group.dataset.bullets||group.dataset.jobs;keys.add(name);if(group.dataset.jobs)keys.add(`_structured_${name}`);}return keys;}
document.getElementById('loadDraft').onchange=async e=>{const input=e.target;try{const file=input.files[0];if(!file)return;if(file.size>800000)throw new Error('This backup file is too large.');let data=null;try{data=JSON.parse(await file.text());}catch{throw new Error('Choose a backup file saved by this application.');}const problem=draftProblem(data);if(problem)throw new Error(problem);restoreFrom(data,`file:${answerKey(data)}`);}catch(err){status.textContent=err.message;}input.value='';};
// “Clear saved progress” and turning off auto-save: this page's saved progress goes at once (the draft this tab saved and copies with the
// same answers; on a page with a name also copies with that name, and strays). Anyone else's is named and kept until “Yes, clear all”.
function savedOthers(){
 const page=draft(),named=!!applicantOf(page),mine=ownedBy(page),own=d=>mine(d)||named&&strayCopy(d);let raw=null,cur=null;
 try{raw=localStorage.getItem(draftKey);}catch{return {list:[]};}try{cur=JSON.parse(raw);}catch{}
 const current=raw!=null&&raw!==lastSaved&&validDraft(cur)&&hasAnswers(cur)&&!own(cur),copies=readCopies().filter(c=>hasAnswers(c)&&!own(c));
 return {list:[...(current?[cur]:[]),...copies],current,copies};
}
// Delete everything saved except the saved progress that savedOthers found. True when saved answers were deleted.
function clearMine({list,current,copies}){
 let removed=false;try{removed=!current&&hasAnswers(readDraft())||readCopies().length>copies.length;if(!current)localStorage.removeItem(draftKey);if(copies.length)localStorage.setItem(copiesKey,JSON.stringify(copies));else localStorage.removeItem(copiesKey);}catch{}
 lastSaved=null;replaceConfirm='';if(foundPending&&!list.some(d=>sameAnswers(d,foundDraft)))foundPending=false;return removed;
}
// Whose saved progress is in a list: first names (full names when first names are alike, the page's applicant included), then copies
// without a name.
function whose(list){
 const named=list.filter(applicantOf),names=[...new Set(shownNames(named,[draft()]))],n=list.length-named.length,copies=s=>n===1?`a ${s}copy without a name`:`${n} ${s}copies without a name`;
 return names.length?{who:`saved progress for ${names.length>1?`${names.slice(0,-1).join(', ')} and ${names[names.length-1]}`:names[0]}`,more:n?copies(''):'',plural:false}:{who:copies('saved '),more:'',plural:n>1};
}
function keptText(list){const {who,more,plural}=whose(list);return `${who[0].toUpperCase()}${who.slice(1)}${more?`, and ${more},`:''} ${plural?'are':'is'} still in this browser.`;}
// “Clear saved progress” becomes “Yes, clear all”; the status says what it deletes (short: what stays after a change disarms it).
function armClear(note,short){clearNote=note;clearNoteShort=short;clearArmed=true;clearAt=performance.now();document.getElementById('forgetProgress').textContent='Yes, clear all';status.textContent=note;}
function disarmClear(){if(!clearArmed)return;clearArmed=false;document.getElementById('forgetProgress').textContent='Clear saved progress';if(status.textContent===clearNote)status.textContent=clearNoteShort;}
// The first press of Clear, or turning auto-save off (off). With nobody else's saved progress here, everything goes at once.
function clearOwn(off){
 const others=savedOthers(),{list}=others;if(!list.length){const had=clearSaved();status.textContent=off?(had?OFF_TEXT:OFF_EMPTY_TEXT):had?CLEARED_TEXT:EMPTY_TEXT;return;}
 const kept=keptText(list),{who,more,plural}=whose(list),done=off?'Browser auto-save is off and your saved progress is cleared.':'Your saved progress is cleared.';
 if(clearMine(others))armClear(`${done} ${kept} Press “Yes, clear all” to delete all saved progress in this browser.`,`${done} ${kept}`);
 else if(off)armClear(`Auto-save is off. Nothing was deleted yet. ${kept} Press “Yes, clear all” to delete ${plural?'them':'it'}.`,`Auto-save is off. ${kept}`);
 else armClear(`This deletes ${who}${more?`, and ${more}`:''}. Press “Yes, clear all” to continue.`,kept);
}
function clearProgress(){
 const now=performance.now();if(now-clearAt<CONFIRM_MS)return;clearAt=now;
 if(clearArmed){disarmClear();status.textContent=clearSaved()?CLEARED_TEXT:EMPTY_TEXT;}else clearOwn(false);
 renderBanner();jumped({scroll:false,keep:document.getElementById('forgetProgress')});if(submitted&&!clearArmed)document.getElementById('forgetProgress').disabled=true;
}
document.getElementById('rememberProgress').onchange=e=>{toggledAt=performance.now();replaceConfirm='';disarmClear();if(e.target.checked)remember();else clearOwn(true);renderBanner();jumped({scroll:false,keep:e.target.closest('.autosave-check')});};
document.getElementById('forgetProgress').onclick=clearProgress;
// Presses that come too soon are ignored: on the banner buttons, Clear and the auto-save box while the banner holds still, on the box within
// CONFIRM_MS of its last change, and after a change under the pointer (see jumped). So are held Enter and a double-click on the cover link.
document.addEventListener('click',e=>{const t=e.target,now=performance.now(),soon=now<jumpUntil||now-tapAt<TAP_MS||e.detail>1&&now-jumpAt<TAP_MS;tapAt=-Infinity;if(t instanceof Element&&(holding&&t.closest('#restoreBanner button,#forgetProgress,.autosave-check')||now-toggledAt<CONFIRM_MS&&t.closest('.autosave-check')||soon&&t.closest('#applicationWorkflow,#signatureDialog')&&!jumpKeep?.contains(t))){e.preventDefault();e.stopPropagation();}},true);
{const noRepeat=e=>{if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault();};restoreBanner?.addEventListener('keydown',noRepeat);document.getElementById('forgetProgress').addEventListener('keydown',noRepeat);}
document.getElementById('reviewCoverLink')?.addEventListener('click',e=>{if(e.detail>1)e.preventDefault();});
{const found=readDraft();if(hasAnswers(found)){foundDraft=found;foundPending=true;}}
document.getElementById('restoreProgress').onclick=e=>{if(foundPending)restoreFromBanner(foundDraft,'found',e.currentTarget);};
// Two tabs saving at the same moment can miss each other's save. When this tab's latest save is no longer the stored draft and no copy has
// its answers, it is kept as a copy here: after every save by another tab (of the draft or of the copies) and when this tab closes.
// A few tries per save, so two tabs never keep saving over each other.
let mineTried='',mineTries=0;
function keepMine(){
 if(submitted||!lastSaved||!document.getElementById('rememberProgress').checked)return;
 let cur=null;try{cur=localStorage.getItem(draftKey);}catch{return;}
 if(cur==null||cur===lastSaved)return;
 if(mineTried!==lastSaved){mineTried=lastSaved;mineTries=0;}
 let mine=null,theirs=null;try{mine=JSON.parse(lastSaved);theirs=JSON.parse(cur);}catch{}
 if(mineTries<5&&validDraft(mine)&&hasAnswers(mine)&&!sameAnswers(mine,theirs)&&!readCopies().some(c=>sameAnswers(c,mine))){mineTries++;archive(mine);}
}
// The other-tab warning lasts while another tab has this application open. Tabs say hello when they open, answer each other, and say bye
// when they close. From a minute after another tab's last save, a hello each minute asks which tabs are still open (a tab that closed
// without saying bye no longer answers). Without that channel the warning clears a minute after the other tab's last save.
const otherTabs=new Set();let tabChannel=null,tabCheck=0;
function openTabChannel(){try{tabChannel=new BroadcastChannel(`${draftKey}-tabs`);tabChannel.onmessage=e=>{const m=e.data;if(!m||typeof m.id!=='string'||m.id===sessionId)return;if(m.type==='bye'){otherTabs.delete(m.id);if(!otherTabs.size)otherTabGone();}else{otherTabs.add(m.id);if(m.type==='hello')tabChannel?.postMessage({type:'here',id:sessionId});}};tabChannel.postMessage({type:'hello',id:sessionId});}catch{tabChannel=null;}}
function otherTabGone(){clearTimeout(tabCheck);if(!otherTab)return;otherTab=false;if(status.textContent===OTHER_TAB)status.textContent=lastSaved&&!saveFailed?SAVED_TEXT:'';renderBanner();}
function askOtherTabs(){clearTimeout(tabCheck);otherTabs.clear();try{tabChannel?.postMessage({type:'hello',id:sessionId});}catch{}tabCheck=setTimeout(()=>{if(!otherTabs.size)otherTabGone();else if(otherTab)tabCheck=setTimeout(askOtherTabs,60000);},1500);}
openTabChannel();
window.addEventListener('pagehide',()=>{keepMine();try{tabChannel?.postMessage({type:'bye',id:sessionId});tabChannel?.close();}catch{}tabChannel=null;});
window.addEventListener('pageshow',e=>{if(e.persisted&&!tabChannel){openTabChannel();if(otherTab)askOtherTabs();}});
// Another tab saved this application: warn, and refresh the banner because that tab may have kept an earlier copy. This tab's own saves never fire it.
window.addEventListener('storage',e=>{
 if(submitted||e.key!==null&&e.key!==draftKey&&e.key!==copiesKey)return;
 disarmClear();
 const autosave=document.getElementById('rememberProgress').checked;
 if(e.key&&e.newValue!=null){otherTab=true;if(autosave)status.textContent=OTHER_TAB;clearTimeout(tabCheck);tabCheck=setTimeout(askOtherTabs,60000);}
 if(e.key)keepMine();
 renderBanner();
});
renderBanner();
const dialog=document.getElementById('signatureDialog'),canvas=document.getElementById('signatureCanvas'),ctx=canvas.getContext('2d');let signingRole='student',drawing=false,drawn=false,lastPoint=null,signatureMode='draw';
function clearPad(){ctx.clearRect(0,0,canvas.width,canvas.height);ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#172938';drawn=false;}
function point(e){const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];}
canvas.addEventListener('pointerdown',e=>{if(signatureMode!=='draw')return;drawing=true;canvas.setPointerCapture(e.pointerId);ctx.beginPath();lastPoint=point(e);ctx.moveTo(...lastPoint);e.preventDefault();});
canvas.addEventListener('pointermove',e=>{if(!drawing)return;const next=point(e);if(!lastPoint||Math.hypot(next[0]-lastPoint[0],next[1]-lastPoint[1])<.5)return;drawn=true;ctx.lineTo(...next);ctx.stroke();lastPoint=next;});
canvas.addEventListener('pointerup',()=>{drawing=false;});canvas.addEventListener('pointercancel',()=>{drawing=false;});
for(const button of document.querySelectorAll('[data-sign]'))button.onclick=()=>{signingRole=button.dataset.sign;document.getElementById('signatureTitle').textContent=signingRole==='student'?'Student Signature':'Parent or Guardian Signature';document.getElementById('signerName').value=signatures[signingRole]?.name||(signingRole==='student'?form.elements.applicant_name.value:'');document.getElementById('typedSignature').textContent=document.getElementById('signerName').value;document.getElementById('signatureConsent').checked=false;document.getElementById('signatureError').textContent='';clearPad();dialog.showModal();document.getElementById('signerName').focus();jumped({ms:0,scroll:false});};
for(const button of document.querySelectorAll('[data-remove-sign]'))button.onclick=()=>{delete signatures[button.dataset.removeSign];renderSignatures();changed();document.getElementById('signatureStatus').textContent='Signature removed.';};
document.getElementById('clearSignature').onclick=clearPad;
document.getElementById('cancelSignature').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>jumped({ms:0,scroll:false}));
for(const input of document.querySelectorAll('[name="signatureMode"]'))input.onchange=()=>{signatureMode=input.value;document.getElementById('drawSignature').hidden=signatureMode!=='draw';document.getElementById('typedSignature').hidden=signatureMode!=='type';document.getElementById('typedSignature').textContent=document.getElementById('signerName').value;};
document.getElementById('signerName').oninput=e=>{document.getElementById('typedSignature').textContent=e.target.value;};
document.getElementById('useSignature').onclick=async()=>{const useButton=document.getElementById('useSignature');if(useButton.disabled)return;const name=document.getElementById('signerName').value.trim();if(!name||!document.getElementById('signatureConsent').checked||signatureMode==='draw'&&!drawn){document.getElementById('signatureError').textContent='Enter your full name, add your signature, and check the consent box.';return;}if(signingRole==='student'&&name.toLocaleLowerCase().replace(/\s+/g,' ')!==form.elements.applicant_name.value.trim().toLocaleLowerCase().replace(/\s+/g,' ')){document.getElementById('signatureError').textContent='Your signature name must match the applicant name in Section 1. Check both before signing.';return;}const role=signingRole,method=signatureMode;let image=null;useButton.disabled=true;try{image=method==='draw'?canvas.toDataURL('image/png'):await typedSignatureImage(name);}catch{image=null;}finally{useButton.disabled=false;}if(!dialog.open)return;signatures[role]={name,at:new Date().toISOString(),method,image};renderSignatures();changed();document.getElementById('signatureStatus').textContent='Signature added. Changes to your answers will require a new signature.';dialog.close();};
window.scholarship={values,cents,totals,moneyNames,makePdf:data=>FCGCPdf.create(data,config,{labels,applicantPhoto:window.FCGCPhoto?.getPreparedPhoto?.()||null,documentNotes:documentNotes(data)})};
function checkCosts(){if(!form.checkValidity()){form.reportValidity();throw new Error('Check the highlighted field.');}const data=values(),missing=moneyNames.slice(0,3).find(n=>!String(data[n]).trim());if(missing){form.elements[missing].focus();throw new Error('Enter all three full-year costs. Use 0 for a cost that does not apply.');}return data;}
async function preparedFiles(){if(typeof window.FCGCAttachments?.getPreparedFiles==='function')return await window.FCGCAttachments.getPreparedFiles()||[];return Array.from(document.getElementById('supportingFiles')?.files||[]);}
async function prepare(){if(submitted&&prepared)return prepared;requireCover();ensureComplete();const data=checkCosts();if(!data.applicant_name.trim())throw new Error('Enter your full name for the personalized cover letter.');if(prepared)return prepared;const revision=answerRevision,files=await preparedFiles(),applicantPhoto=window.FCGCPhoto?.getPreparedPhoto?.()||null;validateAttachments(files);const bytes=await appendAttachments(await FCGCPdf.create(data,config,{labels,applicantPhoto,documentNotes:documentNotes(data)}),files);if(revision!==answerRevision)throw new Error('Your answers or documents changed while the packet was preparing. Review the updated application again.');prepared={file:new File([bytes],`${year}-Fox-Chapel-Scholarship-Application.pdf`,{type:'application/pdf'}),photoFile:applicantPhoto?.file||null,id:crypto.randomUUID()};return prepared;}
function showDownload(file){if(currentUrl)URL.revokeObjectURL(currentUrl);currentUrl=URL.createObjectURL(file);const link=document.getElementById('openPdf');link.href=currentUrl;link.download=file.name;document.getElementById('downloadReady').hidden=false;document.getElementById('sharePdf').hidden=!(navigator.canShare&&navigator.canShare({files:[file]}));return link;}
const reviewDialog=document.getElementById('applicationReviewDialog'),reviewFrame=document.getElementById('applicationReviewFrame');
let reviewUrl=null,reviewRequest=0;
function clearReviewPreview(){reviewFrame.removeAttribute('src');document.getElementById('reviewPdfLink').removeAttribute('href');if(reviewUrl){URL.revokeObjectURL(reviewUrl);reviewUrl=null;}}
reviewDialog.addEventListener('close',()=>{reviewRequest++;clearReviewPreview();});
document.getElementById('backToApplication').onclick=()=>{reviewDialog.close();document.getElementById('applicant_name').focus();};
document.getElementById('continueReview').onclick=()=>{reviewDialog.close();const role=unsignedRole(values());if(role)focusSignature(role);else document.getElementById('submissionConsent').focus();};
document.getElementById('reviewApplication').onclick=async()=>{const button=document.getElementById('reviewApplication'),message=document.getElementById('reviewStatus'),request=++reviewRequest;button.disabled=true;message.textContent='Preparing your application for review…';try{if(submitted||submitting)throw new Error('This application is already being submitted or has been submitted.');document.getElementById('submissionConsent').checked=false;updateSubmitState();const packet=await prepare();if(request!==reviewRequest)return;clearReviewPreview();reviewUrl=URL.createObjectURL(packet.file);document.getElementById('reviewPdfLink').href=reviewUrl;reviewFrame.src=reviewUrl+'#view=FitH';reviewDialog.showModal();document.getElementById('backToApplication').focus();message.textContent='Review the packet, then return to make changes or continue to final confirmation.';}catch(e){message.textContent=e.message;showProblem(e,message);}finally{button.disabled=submitted||submitting;}};

// The photo and document files are never part of saved progress: a change makes the packet out of date but does not rewrite the saved answers.
// A restore waiting to be chosen again is asked afresh, because what it would clear has changed.
// An explanation for a missing document is different. It is a typed answer whose box sits outside the form, so its typing arrives here and
// is handled the way the form handles any answer: signatures reset, progress saved, packet out of date.
function uploadsChanged(e){const detail=e?.detail||{};if(detail.view){refreshErrors();scheduleSummary();return;}if(detail.explanation){if(!submitted){resetSignaturesForChange();update();changed();}return;}if(coverAcknowledged&&!submitted)invalidate();clearPacketProblem();refreshErrors();scheduleSummary();if(replaceConfirm){if(replaceConfirm.startsWith('file:')&&status.textContent===replaceNote)status.textContent='';replaceConfirm='';renderBanner();}if(detail.explanationFlipped&&!submitted){resetSignaturesForChange();update();changed();}}
window.addEventListener('fcgc-attachments-changed',uploadsChanged);
window.addEventListener('fcgc-photo-changed',uploadsChanged);
document.getElementById('fixMyForm')?.addEventListener('click',()=>{if(!submitted&&!jumpToFirstGap()){const role=unsignedRole(values());if(role)focusSignature(role);}jumped();renderSummary();});
document.getElementById('download').onclick=async()=>{const button=document.getElementById('download'),message=document.getElementById('downloadStatus');button.disabled=true;try{message.textContent='Preparing your completed PDF…';const p=await prepare();showDownload(p.file).click();dirty=false;message.textContent='Your completed PDF is ready. Downloading does not submit it.';}catch(e){message.textContent=e.message;showProblem(e,message);}finally{button.disabled=false;}};
document.getElementById('sharePdf').onclick=async()=>{if(prepared)try{await navigator.share({files:[prepared.file],title:`${year} Scholarship Application`});}catch(e){if(e.name!=='AbortError')document.getElementById('downloadStatus').textContent='Use the Open / save link to save your PDF.';}};
document.getElementById('submitApplication').onclick=async()=>{const button=document.getElementById('submitApplication'),message=document.getElementById('submitStatus');message.textContent='';if(submitting)return;try{if(submitted)throw new Error('This application has already been submitted and cannot be changed.');requireCover();ensureComplete();const data=checkCosts();if(!data.applicant_name.trim()||!data.email.trim()){form.elements[!data.applicant_name.trim()?'applicant_name':'email'].focus();throw new Error('Enter your name and email address before submitting.');}const confirmEmail=(data.confirmation_email||data.email||'').trim();if(confirmEmailInput&&confirmEmail&&(!confirmEmailInput.checkValidity()||!EMAIL_RE.test(confirmEmail))){confirmEmailInput.focus();throw new Error('Enter a valid confirmation email address.');}const age=String(data.age??'').trim();if(!/^\d{1,3}$/.test(age)||Number(age)<1||Number(age)>120){form.elements.age.focus();throw new Error('Enter your age so we can check the parent or guardian signature requirement.');}const unsigned=unsignedRole(data);if(unsigned){focusSignature(unsigned);throw new Error(unsigned==='student'?'Please sign the application in Step 4 below.':'A parent or guardian must sign in Step 4 below because the applicant is under 18.');}if(!document.getElementById('submissionConsent').checked)throw new Error('Confirm that you reviewed the application and want to send it to the listed recipients.');if(!config.canSubmit)throw new Error('Online submission is temporarily unavailable. Save your progress and contact the Foundation.');submitting=true;updateSubmitState();message.textContent='Preparing and sending your signed application…';const p=await prepare(),body=new FormData();body.append('pdf',p.file);if(p.photoFile)body.append('photo',p.photoFile);body.append('submissionId',p.id);body.append('year',year);body.append('revision',config.revision);body.append('name',data.applicant_name);body.append('email',data.email);body.append('confirmationEmail',confirmEmail);body.append('age',age);body.append('studentSigned',String(!!signatures.student));body.append('parentSigned',String(!!signatures.parent));body.append('consent','true');body.append('coverLetterAcknowledged','true');body.append('coverLetterVersion',coverVersion);body.append('testApplication',String(!!data.testApplication));body.append('website',document.getElementById('website').value);body.append('token',config.submissionToken||'');
const latestCollegeGpa=[6,5,4,3,2,1].map(i=>String(data[`term_${i}_gpa`]||'').trim()).find(Boolean)||'';
const scoreRoleMap={employee:data.club_position?`Employee (${data.club_position})`:'Club Employee',child:'Child of Employee',both:'Employee & Child of Employee',caddie:'Caddie'};
body.append('scoreFafsa',data.fafsa_submitted==='Yes'?(String(data.student_aid_index||'').trim()||'Submitted'):'Not submitted');
body.append('scoreHighSchool',String(data.high_school||'').trim());
body.append('scoreHsGrad',String(data.high_school_graduation||'').trim());
body.append('scoreTests',String(data.test_scores||'').replace(/\s*\n\s*/g,', ').trim());
body.append('scoreGpaHs',String(data.high_school_gpa||'').trim());
body.append('scoreCollege',String(data.fall_2027_school||'').trim());
body.append('scoreGpaCollege',latestCollegeGpa);
body.append('scoreCareer',String(data.course_of_study||'').trim());
body.append('scoreClubRole',scoreRoleMap[data.club_relationship]||'');
const response=await fetch('/api/applications',{method:'POST',body});let result={};try{result=await response.json()||{};}catch{}if(!response.ok||!result.reference)throw new Error(result.error||'Submission did not complete. Your answers are still here. Please try again in a few minutes.');showDownload(p.file);dirty=false;message.textContent=`Application submitted. Reference: ${result.reference}. ${result.confirmationAccepted?`A confirmation email has been sent to ${confirmEmail}.`:'The confirmation email could not be sent; keep this reference and your PDF.'} This does not indicate a scholarship decision.`;const left=lockSubmitted();message.textContent+=` This submitted application is final and cannot be edited.${left}`;}catch(e){message.textContent=e.message;showProblem(e,message);}finally{submitting=false;updateSubmitState();}};
document.querySelectorAll('[data-year]').forEach(el=>el.textContent=year);document.querySelectorAll('[data-deadline]').forEach(el=>el.textContent=config.deadline);
if(config.updatedAt){const ms=Date.parse(config.updatedAt);if(Number.isFinite(ms)){const formatted='Page updated '+new Date(ms).toLocaleDateString('en-US',{timeZone:'America/New_York'});document.querySelectorAll('[data-updated]').forEach(el=>el.textContent=formatted);}}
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
form.querySelectorAll('input,textarea,select').forEach(el=>{if(!el.hasAttribute('aria-invalid'))el.setAttribute('aria-invalid','false');});
// A control linked to a required-area error stays aria-invalid until that area is complete.
form.addEventListener('blur',e=>{const el=e.target;if(!el.matches?.('input,textarea,select')||el.hasAttribute('data-money'))return;touchedFields.add(el);el.setAttribute('aria-invalid',el.dataset.areaError||userInvalid(el)?'true':'false');},true);
form.addEventListener('input',e=>{const el=e.target;if(!el.matches?.('input,textarea,select')||el.hasAttribute('data-money')||!touchedFields.has(el))return;el.setAttribute('aria-invalid',el.dataset.areaError||userInvalid(el)?'true':'false');});
document.getElementById('loading').hidden=true;document.getElementById('applicationContent').hidden=false;document.title=`${year} Fox Chapel Scholarship Application`;syncNaPanels();update();renderSignatures();
}
fetch('/api/application',{cache:'no-store'}).then(async r=>{if(!r.ok)throw new Error('The current application settings could not load. Please refresh this page.');return r.json();}).then(startApplication).catch(error=>{document.getElementById('loading').textContent=error.message;});
