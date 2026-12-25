import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import type {Attempt, Profile, Concept} from '../shared/course.ts'
import {grade} from './checks.ts'

export class Store {
  database:DatabaseSync
  constructor(filename:string) {
    this.database=new DatabaseSync(filename)
    this.database.exec(`
      PRAGMA foreign_keys=ON;
      PRAGMA secure_delete=ON;
      CREATE TABLE IF NOT EXISTS guests(id TEXT PRIMARY KEY, profile TEXT);
      CREATE TABLE IF NOT EXISTS tickets(
        id TEXT PRIMARY KEY, guest TEXT REFERENCES guests(id) ON DELETE CASCADE,
        concept TEXT NOT NULL, variant INTEGER NOT NULL, created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS attempts(
        ticket TEXT PRIMARY KEY REFERENCES tickets(id) ON DELETE CASCADE,
        decision INTEGER NOT NULL, calculation INTEGER NOT NULL, time INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS by_guest ON tickets(guest,concept);
    `)
  }
  close(){this.database.close()}
  has(guest:string){return !!this.database.prepare('SELECT 1 FROM guests WHERE id=?').get(guest)}
  add(guest:string){this.database.prepare('INSERT INTO guests(id) VALUES(?)').run(guest)}
  remove(guest:string){this.database.prepare('DELETE FROM guests WHERE id=?').run(guest)}
  profile(guest:string):Profile|null {
    const value=this.database.prepare('SELECT profile FROM guests WHERE id=?').get(guest)?.profile
    return typeof value==='string' ? JSON.parse(value) : null
  }
  save(guest:string,p:Profile){
    this.database.prepare('UPDATE guests SET profile=? WHERE id=?').run(JSON.stringify(p),guest)
  }
  history(guest:string):Attempt[] {
    const rows=this.database.prepare(`SELECT concept,decision,calculation,time FROM tickets
      JOIN attempts ON tickets.id=attempts.ticket WHERE guest=? ORDER BY time DESC, attempts.rowid DESC`).all(guest)
    return rows.map(r=>({conceptId:r.concept as Attempt['conceptId'],decision:!!r.decision,
      calculation:!!r.calculation,passed:!!(r.decision && r.calculation),time:Number(r.time)}))
  }
  issue(guest:string,id:Concept){
    const variant=Number(this.database.prepare(`SELECT COUNT(*) AS n FROM tickets
      JOIN attempts ON tickets.id=attempts.ticket WHERE guest=? AND concept=?`).get(guest,id)?.n)
    const ticket=randomUUID()
    this.database.prepare('INSERT INTO tickets VALUES(?,?,?,?,?)').run(ticket,guest,id,variant,Date.now())
    return {variant,ticket}
  }
  check(guest:string,ticket:string,choice:number,value:number){
    const row=this.database.prepare('SELECT concept,variant FROM tickets WHERE id=? AND guest=? AND created>=?')
      .get(ticket,guest,Date.now()-3600000)
    if(!row)return null
    const conceptId=row.concept as Concept
    const result=grade(conceptId,Number(row.variant),choice,value)
    const saved=this.database.prepare('INSERT OR IGNORE INTO attempts VALUES(?,?,?,?)')
      .run(ticket,Number(result.decision),Number(result.calculation),Date.now())
    return saved.changes ? {...result,conceptId} : null
  }
}
