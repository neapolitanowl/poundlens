// Optional reviewed sidecar. Never use a row from a different source snapshot or identity.
export function journeyFor(doc,c,source,year){
 if(!doc||!source||doc.schema!==1||doc.stage!=='reviewed'||doc.year!==year||doc.sourceSha256!==source.sha256)return null;
 const row=doc.rows?.[String(c[1])];return row?.member===c[0]?row:null;
}
export const journeyText=row=>row?[row.from||null,row.to||null].some(Boolean)?(row.from||'Not reproduced')+' → '+(row.to||'Not reproduced'):null:null;
