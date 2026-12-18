const tables = [
 ['settings', 'id INTEGER PRIMARY KEY, name VARCHAR(120) NOT NULL, phone VARCHAR(40) NOT NULL, address VARCHAR(300) NOT NULL, currency VARCHAR(3) NOT NULL'],
 ['users', 'id VARCHAR(36) PRIMARY KEY, username VARCHAR(80) NOT NULL UNIQUE, name VARCHAR(120) NOT NULL, hash VARCHAR(256) NOT NULL, role VARCHAR(20) NOT NULL, active INTEGER NOT NULL, created VARCHAR(30) NOT NULL'],
 ['sessions', 'id VARCHAR(64) PRIMARY KEY, user_id VARCHAR(36) NOT NULL REFERENCES gp_users(id), expires VARCHAR(30) NOT NULL'],
 ['members', 'id VARCHAR(36) PRIMARY KEY, code VARCHAR(30) NOT NULL UNIQUE, first_name VARCHAR(100) NOT NULL, last_name VARCHAR(100) NOT NULL, phone VARCHAR(30) NOT NULL, email VARCHAR(160) NOT NULL, notes VARCHAR(500) NOT NULL, active INTEGER NOT NULL, created VARCHAR(30) NOT NULL'],
 ['plans', 'id VARCHAR(36) PRIMARY KEY, name VARCHAR(100) NOT NULL, days INTEGER NOT NULL, price INTEGER NOT NULL, description VARCHAR(300) NOT NULL, active INTEGER NOT NULL'],
 ['memberships', 'id VARCHAR(36) PRIMARY KEY, member_id VARCHAR(36) NOT NULL REFERENCES gp_members(id), plan_id VARCHAR(36) NOT NULL REFERENCES gp_plans(id), plan_name VARCHAR(100) NOT NULL, start_date VARCHAR(10) NOT NULL, end_date VARCHAR(10) NOT NULL, price INTEGER NOT NULL, status VARCHAR(20) NOT NULL, created VARCHAR(30) NOT NULL'],
 ['payments', 'id VARCHAR(36) PRIMARY KEY, receipt VARCHAR(30) NOT NULL UNIQUE, member_id VARCHAR(36) NOT NULL REFERENCES gp_members(id), membership_id VARCHAR(36) REFERENCES gp_memberships(id), concept VARCHAR(160) NOT NULL, amount INTEGER NOT NULL, method VARCHAR(20) NOT NULL, date VARCHAR(10) NOT NULL, created VARCHAR(30) NOT NULL, user_id VARCHAR(36) NOT NULL REFERENCES gp_users(id), status VARCHAR(20) NOT NULL, void_reason VARCHAR(300) NOT NULL'],
 ['visits', 'id VARCHAR(36) PRIMARY KEY, member_id VARCHAR(36) NOT NULL REFERENCES gp_members(id), date VARCHAR(10) NOT NULL, arrived VARCHAR(30) NOT NULL, departed VARCHAR(30), user_id VARCHAR(36) NOT NULL REFERENCES gp_users(id)'],
 ['expenses', 'id VARCHAR(36) PRIMARY KEY, concept VARCHAR(160) NOT NULL, category VARCHAR(50) NOT NULL, amount INTEGER NOT NULL, date VARCHAR(10) NOT NULL, method VARCHAR(20) NOT NULL, user_id VARCHAR(36) NOT NULL REFERENCES gp_users(id), status VARCHAR(20) NOT NULL, void_reason VARCHAR(300) NOT NULL'],
 ['equipment', 'id VARCHAR(36) PRIMARY KEY, name VARCHAR(120) NOT NULL, area VARCHAR(100) NOT NULL, status VARCHAR(30) NOT NULL, due VARCHAR(10), notes VARCHAR(500) NOT NULL, active INTEGER NOT NULL'],
 ['classes', 'id VARCHAR(36) PRIMARY KEY, name VARCHAR(120) NOT NULL, coach VARCHAR(100) NOT NULL, date VARCHAR(10) NOT NULL, time VARCHAR(5) NOT NULL, capacity INTEGER NOT NULL, status VARCHAR(20) NOT NULL'],
 ['bookings', 'id VARCHAR(36) PRIMARY KEY, class_id VARCHAR(36) NOT NULL REFERENCES gp_classes(id), member_id VARCHAR(36) NOT NULL REFERENCES gp_members(id), created VARCHAR(30) NOT NULL, UNIQUE(class_id,member_id)'],
 ['audit', 'id VARCHAR(36) PRIMARY KEY, user_id VARCHAR(36), actor VARCHAR(120) NOT NULL, action VARCHAR(100) NOT NULL, detail VARCHAR(300) NOT NULL, created VARCHAR(30) NOT NULL']
];
export function schema(engine){
 return tables.map(([name,cols]) => engine==='sqlserver'
 ? "IF OBJECT_ID('dbo.gp_"+name+"','U') IS NULL CREATE TABLE dbo.gp_"+name+" ("+cols.replace(/VARCHAR/g,'NVARCHAR').replace(/REFERENCES gp_/g,'REFERENCES dbo.gp_')+")"
 : "CREATE TABLE IF NOT EXISTS gp_"+name+" ("+cols+")");
}
