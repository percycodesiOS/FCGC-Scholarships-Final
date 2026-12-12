'use strict';
// PDF creation stays on the applicant's device. Settings are read from the live admin configuration.
window.FCGCPdf={async create(data,config,{blank=false,labels={},applicantPhoto=null,documentNotes=[]}={}){
 data=typeof FCGCAnswers.forPrint==='function'?FCGCAnswers.forPrint(data):FCGCAnswers.normalize(data);
 const {PDFDocument,StandardFonts,PDFName,rgb}=PDFLib;
 const [template,patchResponse]=await Promise.all([fetch('application.pdf?v=20261102-2'),fetch('pdf-settings.json?v=20261210-1')]);
 if(!template.ok||!patchResponse.ok)throw new Error('The application template could not load. Your answers are still here.');
 const doc=await PDFDocument.load(await template.arrayBuffer()),form=doc.getForm();
 const font=await doc.embedFont(StandardFonts.TimesRoman),bold=await doc.embedFont(StandardFonts.TimesRomanBold);
 const fields=new Map(form.getFields().map(f=>[f.getName(),f])),overflow=[];
 // Same text everywhere: accents typed as separate marks are joined (NFC), unusual spaces print as spaces, line separators as line breaks,
 // and invisible formatting characters (zero-width spaces, direction marks) are dropped. The soft hyphen stays (the PDF font has it).
 const clean=s=>String(s??'').normalize('NFC').replace(/\r\n?|[\u2028\u2029]/g,'\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u1680\u2000-\u200a\u202f\u205f\u3000]/g,' ').replace(/(?!\u00ad)\p{Cf}/gu,'');
 // hang: indent for the continuation lines of one paragraph (list rows on the Additional Information page). face: measuring font (regular by default).
 function wrap(text,width,size=9,hang='',face=font){const result=[];for(const para of clean(text).split('\n')){if(!para){result.push('');continue;}let line='',lead='';for(const word of para.split(/\s+/)){const next=line?line+' '+word:lead+word;if(face.widthOfTextAtSize(next,size)<=width){line=next;continue;}if(line){result.push(line);line='';lead=hang;}let rest=word;while(face.widthOfTextAtSize(lead+rest,size)>width){let n=1;while(n<rest.length&&face.widthOfTextAtSize(lead+rest.slice(0,n+1),size)<=width)n++;result.push(lead+rest.slice(0,n));rest=rest.slice(n);lead=hang;}line=lead+rest;}result.push(line);}return result;}
 // The PDF's built-in Times font prints English letters and common accents (é, ñ, ü) only. Name the first character it cannot print and where it is;
 // err.field is the answer's form name (na__<area> for an N/A note, signatures.student / signatures.parent for a signer) so the form can take the student there.
 const printable=ch=>{try{font.encodeText(ch);return true;}catch{return false;}},plainLetters={'Ł':'L','ł':'l','Đ':'D','đ':'d','Ħ':'H','ħ':'h','ı':'i','Ŧ':'T','ŧ':'t','Ŋ':'N','ŋ':'n','Ə':'E','ə':'e'};
 function encode(text,label,field=null){const value=clean(text).replaceAll('\n',' ');if(printable(value))return;
  // A leftover accent mark is shown with its letter. The suggestion drops accents one at a time until the letter prints (ễ -> ê, ř -> r).
  const chars=[...value],i=chars.findIndex(ch=>!printable(ch)),bad=i<0?'?':i>0&&/\p{M}/u.test(chars[i])?chars[i-1]+chars[i]:chars[i];
  let plain=plainLetters[bad];if(!plain){const parts=[...bad.normalize('NFD')];while(parts.length>1&&!printable(parts.join('').normalize('NFC')))parts.pop();plain=parts.join('').normalize('NFC');}
  const err=new Error(/\p{L}/u.test(bad)?(plain&&plain!==bad&&printable(plain)?`The letter "${bad}" in ${label} cannot be printed on the PDF form. Type "${plain}" in its place, then try again.`:`The letter "${bad}" in ${label} cannot be printed on the PDF form, which can only print English letters and common accents such as é, ñ and ü. Please spell it with those letters, then try again.`):`The character "${bad}" in ${label} cannot be printed on the PDF form. Remove it or use a plain character instead, then try again.`);
  err.field=field;err.character=bad;throw err;}
 // Repeatable answers are saved one row per line (no bullets); an older saved "• " is not printed.
 const listFields=new Set(Array.isArray(FCGCAnswers.LIST_FIELDS)?FCGCAnswers.LIST_FIELDS:['high_school_activities','honors_awards','interests_hobbies','volunteer_activities','post_school_clubs','other_community_involvement','test_scores','work_jobs','post_school_work_jobs','siblings_names_and_ages']);
 const rows=text=>clean(text).split('\n').map(line=>line.trim().replace(/^•\s*/,'')).filter(Boolean),one=text=>clean(text).replace(/\s+/g,' ').trim();
 // An explanation placed in a multi-field area is labelled with that whole area in Additional Information. forPrint (answers.js) puts it in the
 // print field, or beside a partial answer in the area's first empty field, so every field of an area with "Doesn't apply to me" maps to it.
 const noteFields=a=>a.na&&Array.isArray(a.fields)?[a.printField,...a.fields]:[a.printField];
 const areaLabels=new Map((Array.isArray(FCGCAnswers.AREAS)?FCGCAnswers.AREAS:[]).filter(a=>a&&a.printField&&a.label&&a.printField!==a.id).flatMap(a=>noteFields(a).map(name=>[name,a.label])));
 const label=(name,text='')=>(/^N\/A: /.test(text)&&areaLabels.get(name))||labels[name]||(name==='reference_name_relationship'?'Reference':name.replaceAll('_',' '));
 // Where the student typed an answer: an N/A note placed in any field of an area was typed in that area's na__<id> box.
 const naInputs=new Map((Array.isArray(FCGCAnswers.AREAS)?FCGCAnswers.AREAS:[]).filter(a=>a&&a.na&&a.printField).flatMap(a=>noteFields(a).map(name=>[name,`na__${a.id}`])));
 const fieldOf=(name,text='')=>(/^N\/A: /.test(text)&&naInputs.has(name)&&one(data[naInputs.get(name)])?naInputs.get(name):name);
 // Check the printed answers in page order first, so the character reported is the earliest one on the form (later checks stay as a safety net).
 // An N/A note is checked as the explanation the student typed, under the question's label, in whichever field of the area it was placed.
 for(const area of Array.isArray(FCGCAnswers.AREAS)?FCGCAnswers.AREAS:[]){if(!area||!Array.isArray(area.fields))continue;const na=`na__${area.id}`,note=name=>area.na&&/^N\/A: /.test(clean(data[name]))&&one(data[na]);
  if(note(area.printField))encode(data[na],area.label,na);else for(const name of area.fields)if(note(name))encode(data[na],area.label,na);else encode(data[name],labels[name]||area.label,name);}
 // Wrap [text,size] parts word by word; each word keeps its own size (small labels beside 9pt answers).
 function richWrap(parts,width){const lines=[];let line=[],used=0;
  for(const [text,size] of parts)for(let word of clean(text).split(/\s+/).filter(Boolean))for(;;){
   const space=line.length?font.widthOfTextAtSize(' ',size):0,w=font.widthOfTextAtSize(word,size);
   if(used+space+w<=width){const last=line[line.length-1];if(last&&last.size===size)last.text+=' '+word;else line.push({text:(line.length?' ':'')+word,size});used+=space+w;break;}
   if(line.length){lines.push(line);line=[];used=0;continue;}
   let n=1;while(n<word.length&&font.widthOfTextAtSize(word.slice(0,n+1),size)<=width)n++;
   lines.push([{text:word.slice(0,n),size}]);word=word.slice(n);if(!word)break;
  }
  if(line.length)lines.push(line);return lines;}
 for(const patch of await patchResponse.json()){
  const page=doc.getPage(patch.page);
  // The retired photo reminder spot stays covered and prints no text. Its entry keeps kind photo so a tab still running the older
  // pdf.js prints exactly what it printed before; "retired" (ignored by that code), kind blank or an older cached photo entry all mean no text here.
  if(patch.retired||patch.kind==='blank'||patch.kind==='photo'){page.drawRectangle({x:patch.x,y:patch.y,width:patch.width,height:patch.height,color:rgb(1,1,1)});continue;}
  const value=patch.kind==='footer'?`March ${config.year}`:patch.kind==='year'?config.year+(patch.suffix||''):patch.kind==='academicYear'?`${config.year}-${Number(config.year)+1}`:patch.kind==='awardsYear'?`SCHOLARSHIP OR GRANT AWARDED FOR ${config.year}-${Number(config.year)+1}`:patch.kind==='destination'?'Complete and submit this application on the Foundation website.':`Deadline: ${config.deadline}`;
  const face=patch.bold?bold:font;encode(value,patch.kind);let size=patch.size;
  while(size>6.5&&face.widthOfTextAtSize(value,size)>patch.width)size-=.1;
  page.drawRectangle({x:patch.x,y:patch.y,width:patch.width,height:patch.height,color:rgb(1,1,1)});
  page.drawText(value,{x:patch.x+.5,y:patch.baseline??patch.y+2,size,font:face,color:rgb(0,0,0)});
 }
 for(const f of fields.values())if(f instanceof PDFLib.PDFTextField){
  f.removeMaxLength();f.setFontSize(9);
  for(const w of f.acroField.getWidgets()){const mk=w.getAppearanceCharacteristics();if(mk){mk.dict.delete(PDFName.of('BG'));mk.dict.delete(PDFName.of('BC'));}w.getOrCreateBorderStyle().setWidth(0);}
 }
 // Draw the same square selection marks in every generated PDF.
 const selections=[];
 for(const [name,f] of fields){
  if(f instanceof PDFLib.PDFCheckBox||f instanceof PDFLib.PDFRadioGroup){
   const radio=f instanceof PDFLib.PDFRadioGroup,options=radio?f.getOptions():[];
   f.acroField.getWidgets().forEach((w,i)=>selections.push({page:name.startsWith('relationship_')?0:2,rect:w.getRectangle(),on:radio?data[name]===options[i]:data[name]===true,radio}));
   form.removeField(f);fields.delete(name);
  }
 }

 function setText(name,value){const f=fields.get(name);if(!(f instanceof PDFLib.PDFTextField))return;let text=clean(value);const lbl=label(name,text);encode(text,lbl,fieldOf(name,text));const rect=f.acroField.getWidgets()[0].getRectangle();let size=9;
  if(f.isMultiline()){if(wrap(text,rect.width-5).length>Math.floor(rect.height/10)){overflow.push(`${lbl}: ${text}`);text='See Additional Information.';}}
  // A narrow box (ZIP, state, GPA, amounts) may shrink its answer to 7.5pt before falling back to "*" with the answer in Additional Information.
  else{const flat=text.replace(/\s*\n\s*/g,' ');if(rect.width<65)while(size>7.5&&font.widthOfTextAtSize(flat,size)>rect.width-5)size-=.25;if(font.widthOfTextAtSize(flat,size)>rect.width-5){size=9;overflow.push(`${lbl}:${text.includes('\n')?'\n':' '}${text}`);text=rect.width<65?'*':'See addl. info.';}else text=flat;}
  f.setFontSize(size);f.setText(text);
 }
 // Never moves text to Additional Information (used once that page is built), so nothing can be lost.
 function fitText(name,value){const f=fields.get(name);if(!(f instanceof PDFLib.PDFTextField))return;const text=clean(value).replace(/\s*\n\s*/g,' '),max=f.acroField.getWidgets()[0].getRectangle().width-5;encode(text,label(name,text),name);let size=9;while(size>6&&font.widthOfTextAtSize(text,size)>max)size-=.25;f.setFontSize(size);f.setText(text);}
 const paired=new Set([...fields.keys()].filter(n=>n.endsWith('_continued')).map(n=>n.slice(0,-10)));
 // Reference: "Name, relationship" from the two current answers; otherwise the earlier combined answer as saved.
 {const who=one(data.reference_name),relation=one(data.reference_relationship);encode(who,labels.reference_name||'Reference name','reference_name');encode(relation,labels.reference_relationship||'Relationship to you','reference_relationship');if(who||relation)data.reference_name_relationship=[who,relation].filter(Boolean).join(', ');}
 // Relationship details that have no template box print in the open band under the start-date line (page 1, y 371-429).
 let bandLines=[],siblingLines=[];
 {const parent=one(data.club_parent_name),since=one(data.club_parent_start_date),caddie=one(data.caddie_start_date),band=[];
  encode(parent,labels.club_parent_name||'Parent or guardian at the Club','club_parent_name');encode(since,labels.club_parent_start_date||'Their start date','club_parent_start_date');encode(caddie,labels.caddie_start_date||'Caddie start date','caddie_start_date');
  if(parent||since)band.push([...(parent?[['Parent or guardian at the Club:',8.52],[parent,9]]:[]),...(since?[[parent?'· Their start date:':'Parent or guardian start date at the Club:',8.52],[since,9]]:[])]);
  if(caddie)band.push([['Caddie start date:',8.52],[caddie,9],['(caddies are independent contractors)',8.52]]);
  bandLines=band.flatMap(item=>richWrap(item,433));
  if(bandLines.length>2){for(const item of band)overflow.push(item.map(([text])=>text).join(' '));bandLines=richWrap([['Club relationship details:',8.52],['See Additional Information.',9]],433);}}
 for(const [name,value] of Object.entries(data)){
  if(name==='additional_information'||name==='signatures'||paired.has(name)||name.startsWith('annual_')||/^aid_\d_(amount|institution)$/.test(name)||name.endsWith('_typed_name')||name==='confirmation_email')continue;
  const f=fields.get(name);if(!f)continue;
  // Siblings: rows joined with "; ", printed on the box's two ruled lines (drawn after flattening); more continues in Additional Information.
  if(name==='siblings_names_and_ages'){const list=rows(value),text=list.join('; ');if(text){const lbl=label(name,text);encode(text,lbl,fieldOf(name,text));siblingLines=wrap(text,f.acroField.getWidgets()[0].getRectangle().width-5);if(siblingLines.length>2){overflow.push({text:`${lbl}:${list.length>1?'\n':' '}${list.join('\n')}`,hang:list.length>1});siblingLines=['See Additional Information.'];}}continue;}
  if(f instanceof PDFLib.PDFCheckBox){if(value)f.check();}
  else if(f instanceof PDFLib.PDFRadioGroup){if(value==='Yes'||value==='No')f.select(value);}
  else if(/^aid_(\d)_name$/.test(name)){
   const n=name.match(/^aid_(\d)_name$/)[1];
   const inst=clean(data[`aid_${n}_institution`]).trim();encode(inst,label(`aid_${n}_institution`),`aid_${n}_institution`);
   const awardName=clean(value).trim();
   const combined=awardName&&inst?`${awardName} (${inst})`:(awardName||inst);
   setText(name,combined);
  }
  else setText(name,value);
 }
 // List answers print inline as "row; row" on the two lines; if they do not fit, the full list goes to Additional Information, one row per line.
 for(const name of paired){const list=listFields.has(name),items=list?rows(data[name]):[],text=list?items.join('\n'):clean(data[name]),lbl=label(name,text);encode(text,lbl,fieldOf(name,text));const first=fields.get(name),second=fields.get(name+'_continued');const firstW=first.acroField.getWidgets()[0].getRectangle().width-5,secondW=second.acroField.getWidgets()[0].getRectangle().width-5;const lines=wrap(list?items.join('; '):text,firstW);let a=lines.shift()||'',b=lines.join(' ');if(wrap(b,secondW).length>1){overflow.push({text:`${lbl}:${text.includes('\n')?'\n':' '}${text}`,hang:list&&items.length>1});a='See Additional Information.';b='';}first.setText(a);second.setText(b);}
 if(!blank){const totals=window.scholarship.totals(data);if(!totals)throw new Error('Check the highlighted dollar amounts.');for(const name of window.scholarship.moneyNames)setText(name,(window.scholarship.cents(data[name])/100).toFixed(2));for(const [name,value] of Object.entries(totals))setText(name,(value/100).toFixed(2));}
 // Wrap at the real line-field width (rect minus the same 5pt setText allows) so every line fits its field and no text is dropped.
 const aiRect=fields.get('additional_information_line_01')?.acroField.getWidgets()[0].getRectangle(),aiWidth=aiRect?aiRect.width-5:429,own=clean(data.additional_information);encode(own,labels.additional_information||'Additional Information','additional_information');
 // A required document the applicant could not include: their explanation prints right after their own Additional Information text, on
 // the form's existing lines and continuation pages. No field or question is added to the form. The caller sends only the rows that are
 // complete because of an explanation; this file cannot see which rows have files.
 const docNotes=blank?[]:(Array.isArray(documentNotes)?documentNotes:[]).map(n=>({label:one(n?.label),text:one(n?.text),field:typeof n?.field==='string'?n.field:null})).filter(n=>n.label&&n.text);
 for(const n of docNotes)encode(n.text,`your explanation for the missing ${n.label}`,n.field);
 if(docNotes.length)overflow.unshift({text:`Required documents not included, with the applicant's explanation:\n${docNotes.map(n=>`${n.label}: ${n.text}`).join('\n')}`,hang:true});
 let lines=[];for(const entry of [own,...overflow]){const text=typeof entry==='string'?entry:entry.text;if(!text)continue;if(lines.length)lines.push('');lines.push(...wrap(text,aiWidth,9,entry.hang?'    ':''));}
 for(let i=1;i<=27;i++)fitText(`additional_information_line_${String(i).padStart(2,'0')}`,lines.shift()||'');
 const continued=[];while(lines.length){const page=doc.addPage([612,792]);continued.push(page);page.drawText('Additional Information (continued)',{x:50,y:742,size:14,font:bold});for(let y=714;lines.length&&y>54;y-=15)page.drawText(lines.shift(),{x:50,y,size:9,font});}
 // Label each continuation page with the applicant and its place, so a loose printed page can be matched to its packet.
 continued.forEach((page,i)=>{let who=one(data.applicant_name),size=8;const note=n=>`${n?n+' - ':''}Additional Information (continued), page ${i+1} of ${continued.length}`;while(size>6&&font.widthOfTextAtSize(note(who),size)>512)size-=.25;while(who.length>1&&font.widthOfTextAtSize(note(who),size)>512)who=who.slice(0,-2)+'…';page.drawText(note(who),{x:50,y:30,size,font,color:rgb(.3,.3,.3)});});
 const signed=[],drawnSignatures=[];
 for(const [role,fieldName] of [['student','student_typed_name'],['parent','parent_guardian_typed_name']]){
  const signature=data.signatures?.[role];if(!signature)continue;
  // Drawn signatures and typed ones with script ink (image) print as images; an older typed signature without an image prints its name.
  const box=fields.get(fieldName).acroField.getWidgets()[0].getRectangle();encode(signature.name,role==='student'?'Student signature':'Parent or guardian signature',`signatures.${role}`);
  if(signature.image){const image=await doc.embedPng(signature.image);const scale=Math.min(box.width/image.width,box.height/image.height);drawnSignatures.push({image,box:{x:box.x,y:box.y,width:image.width*scale,height:image.height*scale}});}
  else fitText(fieldName,signature.name);
  // The signer's name on one line, spaces collapsed (a pasted tab or line break would otherwise stop the PDF).
  signed.push(`${role==='student'?'Student':'Parent / guardian'}: ${one(signature.name)} - electronically signed ${new Date(signature.at).toLocaleString('en-US',{timeZone:'America/New_York'})} ET`);
 }
 if(signed.length){const page=doc.getPage(3);page.drawText('Electronic signatures applied by the signers with their consent.',{x:89,y:256,size:8,font});signed.forEach((line,i)=>{let size=8;while(size>6&&font.widthOfTextAtSize(line,size)>435)size-=.25;page.drawText(line,{x:89,y:244-i*12,size,font});});}
 form.updateFieldAppearances(font);
 form.flatten();for(const page of doc.getPages())page.node.delete(PDFName.of('Annots'));doc.catalog.delete(PDFName.of('AcroForm'));
 for(const {page:pi,rect:r,on,radio} of selections){const page=doc.getPage(pi);
  page.drawRectangle({x:r.x-9,y:r.y-5,width:radio?60:r.width+15,height:r.height+9,color:rgb(1,1,1)});
  page.drawRectangle({x:r.x+1,y:r.y+1,width:8.5,height:8.5,borderWidth:.7,borderColor:rgb(0,0,0)});
  if(on){page.drawLine({start:{x:r.x+2.3,y:r.y+5},end:{x:r.x+4.4,y:r.y+2.6},thickness:1,color:rgb(0,0,0)});page.drawLine({start:{x:r.x+4.4,y:r.y+2.6},end:{x:r.x+8.3,y:r.y+8},thickness:1,color:rgb(0,0,0)});}
 }
 // Page 1 extras, painted after flattening: the relationship band on the template's row grid, and sibling lines just above the two rules.
 bandLines.forEach((line,i)=>{let x=89.06;for(const {text,size} of line){doc.getPage(0).drawText(text,{x,y:413.23-i*19.68,size,font,color:rgb(0,0,0)});x+=font.widthOfTextAtSize(text,size);}});
 siblingLines.forEach((line,i)=>doc.getPage(0).drawText(line,{x:89.5,y:[178.78,159.1][i],size:9,font,color:rgb(0,0,0)}));
 // Match both signature labels without moving the approved signature lines.
 for(const [label,y] of [['Student Signature',386.23],['Parent or Guardian Signature',307.49]]){
  const page=doc.getPage(3),size=8.52;
  page.drawRectangle({x:359,y:y-2,width:166,height:13,color:rgb(1,1,1)});
  page.drawText(label,{x:442-bold.widthOfTextAtSize(label,size)/2,y,size,font:bold,color:rgb(0,0,0)});
 }
 // Subtle emphasis only: retain all other existing wording and lines.
 for(const box of [{x:80,y:279,width:452,height:169},{x:80,y:114,width:452,height:111}])doc.getPage(3).drawRectangle({...box,color:rgb(.15,.5,.3),opacity:.07,borderColor:rgb(.64,.75,.67),borderWidth:.6});

 // Flattened empty-field appearances can be opaque. Paint signatures last.
 for(const {image,box} of drawnSignatures)doc.getPage(3).drawImage(image,box);
 // Prepend the reviewed original (or admin-uploaded replacement) only after indexed application/signature work.
 // Personalize a copy of its salutation; the master letter and body remain unchanged.
 {
  let response=config.customCoverLetter?await fetch('/api/cover-letter',{cache:'no-store'}):null;
  if(!response||!response.ok)response=await fetch('cover-letter.pdf?v=20261127-f4709175');
  if(!response.ok)throw new Error('The original cover letter could not load. Please try the download again.');
  const cover=await PDFDocument.load(await response.arrayBuffer());
  if(!blank){
   const name=clean(data.applicant_name).replaceAll('\n',' ').trim();
   if(!name)throw new Error('Enter your full name before downloading your personalized application packet.');
   const greeting=`Dear ${name},`,greetingLines=wrap(greeting,466,11.04);
   if(greetingLines.length>2)throw new Error('Your full name needs more room on the cover letter. Contact the Foundation for help with your packet.');
   const page=cover.getPage(0),coverFont=await cover.embedFont(StandardFonts.TimesRoman);
   page.drawRectangle({x:71.5,y:613,width:469,height:17,color:rgb(1,1,1)});
   greetingLines.forEach((line,i)=>page.drawText(line,{x:72.024,y:619-i*13,size:11.04,font:coverFont,color:rgb(0,0,0)}));
  }
  const pages=await doc.copyPages(cover,cover.getPageIndices());
  pages.forEach((page,index)=>doc.insertPage(index,page));
 }
 // Place the Applicant Photo cleanly on Page 1 (front of the packet) when uploaded so every printed packet opens with the student photo.
 if(applicantPhoto?.bytes){
  const embedded=await doc.embedJpg(applicantPhoto.bytes);
  const photoPage=doc.insertPage(0,[612,792]);
  const titleName=clean(data.applicant_name||'Applicant').replaceAll('\n',' ').trim()||'Applicant';
  photoPage.drawText('FOX CHAPEL GOLF CLUB SCHOLARSHIP FOUNDATION',{x:54,y:736,size:10,font:bold,color:rgb(.64,.54,.33)});
  // The whole name stays in the title: it shrinks from 16pt to 11pt as needed, then wraps (at most three lines, all above the photo frame).
  const title=`${config.year} Applicant Photo - ${titleName}`;let titleSize=16;while(titleSize>11&&bold.widthOfTextAtSize(title,titleSize)>504)titleSize-=.5;
  wrap(title,504,titleSize,'',bold).slice(0,3).forEach((line,i)=>photoPage.drawText(line,{x:54,y:714-i*(titleSize+4),size:titleSize,font:bold,color:rgb(.08,.24,.2)}));
  const fit=embedded.scaleToFit(420,520);
  const px=(612-fit.width)/2,py=140+(520-fit.height)/2;
  photoPage.drawRectangle({x:px-6,y:py-6,width:fit.width+12,height:fit.height+12,borderColor:rgb(.82,.82,.77),borderWidth:1,color:rgb(.98,.97,.95)});
  photoPage.drawImage(embedded,{x:px,y:py,width:fit.width,height:fit.height});
 }
 if(data.testApplication)for(const page of doc.getPages())page.drawText('TEST APPLICATION - FICTIONAL ANSWERS - DO NOT PROCESS',{x:52,y:12,size:8,font:bold,color:rgb(.65,.15,.1)});
 doc.catalog.delete(PDFName.of('StructTreeRoot'));doc.catalog.delete(PDFName.of('MarkInfo'));
 doc.setTitle(`${config.year} Fox Chapel Scholarship Application`);doc.setAuthor('Fox Chapel Golf Club Scholarship Foundation, Inc.');
 return doc.save();
}};
