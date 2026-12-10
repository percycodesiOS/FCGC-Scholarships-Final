'use strict';
// Keep saved progress compatible when presentation fields are consolidated.
window.FCGCAnswers={normalize(answers){
 const data={...answers};
 const employee=data.relationship_employee===true,child=data.relationship_child_of_employee===true,caddie=data.relationship_caddie===true;
 const selected=['employee','child','both','caddie'].includes(data.club_relationship);
 // A legacy draft can select caddie and an employment role together. Leave that
 // choice open for the applicant rather than discarding either relationship.
 if(!selected){
  if(caddie&&(employee||child))data.club_relationship='';
  else if(employee&&child)data.club_relationship='both';
  else if(employee)data.club_relationship='employee';
  else if(child)data.club_relationship='child';
  else if(caddie)data.club_relationship='caddie';
  else data.club_relationship='';
 }
 if(!selected&&data.club_relationship==='caddie'&&!data.caddie_start_date&&!employee){
  data.caddie_start_date=data.employment_start_date||'';
 }
 if(data.club_relationship){
  data.relationship_employee=['employee','both'].includes(data.club_relationship);
  data.relationship_child_of_employee=['child','both'].includes(data.club_relationship);
  data.relationship_caddie=data.club_relationship==='caddie';
 }
 const text=value=>typeof value==='string'?value.trim():'';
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
 return data;
}};
