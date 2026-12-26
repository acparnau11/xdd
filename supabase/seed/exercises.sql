-- ============================================================================
-- Seed: biblioteca global de ejercicios (user_id = NULL → solo lectura para todos)
-- Ejecutar DESPUÉS de 0001_schema.sql
-- Sintaxis de arrays text[]: '{"elem1","elem2"}'
-- ============================================================================

insert into public.exercises (user_id, name, primary_muscle, secondary_muscles, equipment, movement_type, technique, variants) values
-- Pecho
(null, 'Press banca con barra', 'chest', '{"triceps","front_delts"}', 'barbell', 'push', 'Escápulas retraídas y deprimidas, pies firmes, barra a media distancia de la línea de los pezones. Control 2-3s bajada.', '{"press banca inclinado","banca con mancuernas","banca agarre cerrado"}'),
(null, 'Press banca inclinado con mancuernas', 'chest', '{"front_delts","triceps"}', 'dumbbells', 'push', 'Inclinación 30-45°. Codos a ~45° del torso, no a 90°.', '{"press inclinado con barra","inclinado en Smith"}'),
(null, 'Press banca declinado', 'chest', '{"chest","triceps"}', 'barbell', 'push', 'Inclinación negativa del banco; énfasis en pectoral bajo.', '{"declinado con mancuernas"}'),
(null, 'Aperturas con mancuernas', 'chest', '{"chest"}', 'dumbbells', 'isolation', 'Codos semiflexionados, apertura amplia controlando estiramiento; sin rebote.', '{"aperturas en polea","peck deck","aperturas declinadas"}'),
(null, 'Cruces en polea', 'chest', '{"chest"}', 'cable', 'isolation', 'Cruce de cables de alto a bajo para pectoral superior; squeezing final.', '{"cruces de baja a alta","polea sola"}'),
(null, 'Fondos en paralelas', 'chest', '{"triceps","chest"}', 'bodyweight', 'push', 'Torso inclinado hacia adelante para énfasis pectoral; codos hacia outside.', '{"fondos lastrados","fondos en anillas"}'),
-- Espalda
(null, 'Dominadas', 'back', '{"lats","biceps"}', 'bodyweight', 'pull', 'Agarre pronado al ancho de hombros; inicio con escápulas deprimidas, tracción a codos.', '{"dominadas supinadas (chin-up)","dominadas neutras","dominadas lastradas"}'),
(null, 'Jalón al pecho', 'back', '{"lats","biceps"}', 'cable', 'pull', 'Sentado, barra a clavícula, torso casi estático; sin balanceo.', '{"jalón agarre cerrado","jalón agarre inverso"}'),
(null, 'Remo con barra', 'back', '{"lats","midback","biceps"}', 'barbell', 'pull', 'Bisagra ~45°, espalda neutra, barra al abdomen; sin impulso lumbar.', '{"remo Pendlay","remo con mancuerna a una mano"}'),
(null, 'Remo con mancuerna a una mano', 'back', '{"lats","midback","biceps"}', 'dumbbells', 'pull', 'Apoyo en banco, tracción hacia cadera; estiramiento completo abajo.', '{"remo en máquina","remo T-bar"}'),
(null, 'Polea alta sentada', 'back', '{"lats","midback"}', 'cable', 'pull', 'Seated cable row, pecho erguido, juntar escápulas al final.', '{"remador en máquina Hammer"}'),
(null, 'Face pull', 'back', '{"rear_delts","rotadores"}', 'cable', 'pull', 'Polea a la altura de la cara, tracción hacia la frente, codos altos; saludabilidad del hombro.', '{"face pull con cuerda","reverse fly"}'),
-- Hombros
(null, 'Press militar con barra', 'shoulders', '{"triceps","core"}', 'barbell', 'push', 'De pie, core tenso, barra vertical sobre cráneo; sin arquear lumbar.', '{"press militar sentado","overhead press con mancuernas"}'),
(null, 'Press Arnold', 'shoulders', '{"front_delts","lateral_delts","triceps"}', 'dumbbells', 'push', 'Rotación de muñecas al subir; énfasis en deltoides anterior.', '{"press Arnold con mancuernas sentado"}'),
(null, 'Elevaciones laterales', 'shoulders', '{"lateral_delts"}', 'dumbbells', 'isolation', 'Codos semiflexionados, subir hasta altura de hombros sin impulso; pausa arriba.', '{"laterales en polea","laterales con banda","elevación lateral lean-away"}'),
(null, 'Elevaciones frontales', 'shoulders', '{"front_delts"}', 'dumbbells', 'isolation', 'Alternativo o simultáneo; hasta altura de hombros.', '{"frontales con disco","en polea baja"}'),
(null, 'Pájaros / reverse fly', 'shoulders', '{"rear_delts"}', 'dumbbells', 'isolation', 'Torso inclinado, apertura lateral; sin encoger trapecios.', '{"pájaros en máquina","reverse fly en polea"}'),
(null, 'Encogimientos de hombros', 'shoulders', '{"traps"}', 'dumbbells', 'isolation', 'Elevación vertical pura de escápulas; sin rotación.', '{"encogimientos con barra","en máquina Smith"}'),
-- Brazos
(null, 'Curl con barra recta', 'arms', '{"biceps","forearms"}', 'barbell', 'isolation', 'Codos fijos al costado; sin balanceo de cadera.', '{"curl con barra Z","curl Scott","curl en polea"}'),
(null, 'Curl alterno con mancuernas', 'arms', '{"biceps"}', 'dumbbells', 'isolation', 'Supinación completa al subir; pausa arriba.', '{"curl martillo","curl inclinado","curl arrastrado"}'),
(null, 'Curl martillo', 'arms', '{"biceps","brachialis","forearms"}', 'dumbbells', 'isolation', 'Agarre neutro; énfasis braquial y antebrazo.', '{"curl cuerda en polea","curl reverso"}'),
(null, 'Press francés', 'arms', '{"triceps"}', 'barbell', 'isolation', 'Codos fijos, barra a la frente; control excéntrico.', '{"skull crushers con barra EZ","press francés con mancuernas"}'),
(null, 'Extensión de tríceps en polea', 'arms', '{"triceps"}', 'cable', 'isolation', 'Soga o barra; extensión completa sin mover codos.', '{"pushdown con cuerda","extensión sobre cabeza en polea"}'),
(null, 'Fondos en banco', 'arms', '{"triceps","chest"}', 'bodyweight', 'push', 'Codos hacia atrás, no a los lados; profundidad hasta 90°.', '{"fondos lastrados","fondos en anillas"}'),
-- Piernas (cuádriceps/glúteos)
(null, 'Sentadilla con barra (back squat)', 'quads', '{"glutes","core","spine_erectors"}', 'barbell', 'squat', 'Barra trapecio/alta, pisada estable, rodillas en línea con pies; profundidad a control.', '{"sentadilla frontal","sentadilla goblet","sentadilla Smith","sentadilla búlgara"}'),
(null, 'Prensa de piernas', 'quads', '{"glutes"}', 'machine', 'squat', 'Pies según énfasis; no despegar lumbar del respaldo al bajar.', '{"prensa a una pierna","hack squat","prensa 45°"}'),
(null, 'Extensión de cuádriceps', 'quads', '{"quads"}', 'machine', 'isolation', 'Sin peso excesivo ni impulso; pausa contraída arriba.', '{"extensión a una pierna"}'),
(null, 'Zancadas / Lunges', 'quads', '{"glutes","hamstrings"}', 'dumbbells', 'squat', 'Paso largo, rodilla trasera cerca del suelo; torso erguido.', '{"zancadas búlgaras","walking lunges","zancadas inversas","split squat"}'),
(null, 'Sentadilla búlgara', 'quads', '{"glutes","hamstrings"}', 'dumbbells', 'squat', 'Pie trasero elevado; torso ligeramente inclinado para glúteo.', '{"búlgara con barra"}'),
-- Isquiotibiales / glúteos
(null, 'Peso muerto conventional', 'hamstrings', '{"glutes","back","forearms"}', 'barbell', 'hinge', 'Bisagra de cadera, barra pegada, espalda neutra; la cadera no baja demasiado.', '{"peso muerto sumo","Romanian deadlift","peso muerto deficiency"}'),
(null, 'Peso muerto rumano', 'hamstrings', '{"glutes","lower_back"}', 'barbell', 'hinge', 'Cadera atrás, barra rozando muslos; sentir estiramiento isquios.', '{"RDL con mancuernas","RDL a una pierna"}'),
(null, 'Hip thrust', 'glutes', '{"hamstrings","core"}', 'barbell', 'hinge', 'Empuje de cadera, mentón recogido, pausa arriba 1s; sin hiperextender lumbar.', '{"hip thrust a una pierna","glute bridge"}'),
(null, 'Curl femoral tumbado', 'hamstrings', '{"hamstrings","calves"}', 'machine', 'isolation', 'Control total, sin despegar cadera.', '{"curl femoral sentado","curl nórdico"}'),
-- Gemelos
(null, 'Elevación de talones de pie', 'calves', '{"calves"}', 'machine', 'isolation', 'Rango completo: estiramiento abajo, contracción arriba con pausa.', '{"elevación a una pierna"}'),
(null, 'Elevación de talones sentado', 'calves', '{"calves"}', 'machine', 'isolation', 'Rodilla a 90° enfatiza sóleo; rango completo.', '{"elevación de pie (gastrocnemio)"}'),
-- Core
(null, 'Plancha abdominal', 'core', '{"core","shoulders"}', 'bodyweight', 'isolation', 'Cuerpo alineado, glúteos y abs tensos; sin caer la cadera.', '{"plancha dinámica","plancha con peso"}'),
(null, 'Rueda abdominal', 'core', '{"core","lats"}', 'wheel', 'isolation', 'Retroversión pélvica al rodar; sin arquear lumbar.', '{"rueda de rodillas","rueda de pie"}'),
(null, 'Elevación de piernas colgado', 'core', '{"lower_abs","grip"}', 'pullup_bar', 'isolation', 'Elevar pelvis al final del rango, sin balanceo.', '{"elevación de rodillas colgado","dead bug"}'),
(null, 'Crunch en polea', 'core', '{"abs"}', 'cable', 'isolation', 'Flexión de columna con cadera fija.', '{"crunch en máquina","crunch declinado"}'),
(null, 'Pallof press', 'core', '{"core","obliques"}', 'cable', 'isolation', 'Anti-rotación; empujar sin dejar que el cable gire el torso.', '{"pallof press a una pierna","chop/lift"}'),
-- Cardio
(null, 'Cinta (incline walk)', 'cardio', '{"full_body","calves"}', 'treadmill', 'cardio', 'Caminar en inclinación 8-12% a 4-5 km/h; FC zona baja-media.', '{"cinta rápida","sprints intervalados"}'),
(null, 'Bicicleta', 'cardio', '{"quads","glutes"}', 'bike', 'cardio', 'Resistencia media; cadencia 70-90 rpm.', '{"bicicleta intervalada","air bike"}'),
(null, 'Escaladora (StairMaster)', 'cardio', '{"glutes","quads","calves"}', 'stairmaster', 'cardio', 'No apoyarse en el reposamanos; paso completo.', '{"escalera a ritmo alto"}'),
(null, 'Elíptica', 'cardio', '{"full_body"}', 'elliptical', 'cardio', 'Impacto articular cero; resistencia progresiva.', '{"elíptica inversa"}'),
(null, 'Remo ergómetro', 'cardio', '{"back","legs","core"}', 'rower', 'cardio', 'Secuencia piernas-tronco-brazos y vuelta; ritmo 1-2:30/500m.', '{"remo intervalado"}');