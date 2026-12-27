-- ============================================================================
-- Seed: biblioteca global de alimentos (user_id = NULL → solo lectura)
-- Ejecutar DESPUÉS de 0001_schema.sql. Idempotente: solo inserta los nombres
-- que aún no existen como alimento global (unique(user_id,name,brand) no
-- deduplica user_id NULL, por eso el guard explícito).
-- Valores por 100 g: referencias aproximadas (base USDA/Tabatda). El usuario
-- puede crear alimentos personalizados con valores exactos de su producto.
-- per_100g: {"kcal","protein_g","carbs_g","fat_g","fiber_g","sodium_mg","potassium_mg"}
-- ============================================================================

insert into public.foods (user_id, name, brand, per_100g, state_at_100g, category)
select v.user_id, v.name, v.brand, v.per_100g::jsonb, v.state_at_100g, v.category
from (values
-- ---------------- Proteína animal ----------------
(null, 'Pechuga de pollo (cocinada)', null, '{"kcal":165,"protein_g":31,"carbs_g":0,"fat_g":3.6,"fiber_g":0,"sodium_mg":74,"potassium_mg":256}', 'cooked', 'protein'),
(null, 'Muslo de pollo (cocinado, sin piel)', null, '{"kcal":209,"protein_g":26,"carbs_g":0,"fat_g":11,"fiber_g":0,"sodium_mg":83,"potassium_mg":240}', 'cooked', 'protein'),
(null, 'Pechuga de pavo (cocinada)', null, '{"kcal":135,"protein_g":30,"carbs_g":0,"fat_g":0.7,"fiber_g":0,"sodium_mg":60,"potassium_mg":350}', 'cooked', 'protein'),
(null, 'Ternero magro (cocinado)', null, '{"kcal":187,"protein_g":26,"carbs_g":0,"fat_g":9,"fiber_g":0,"sodium_mg":55,"potassium_mg":350}', 'cooked', 'protein'),
(null, 'Carne picada 80/20 (cocinada)', null, '{"kcal":254,"protein_g":17,"carbs_g":0,"fat_g":20,"fiber_g":0,"sodium_mg":66,"potassium_mg":300}', 'cooked', 'protein'),
(null, 'Solomillo de cerdo (cocinado)', null, '{"kcal":147,"protein_g":26,"carbs_g":0,"fat_g":4,"fiber_g":0,"sodium_mg":45,"potassium_mg":380}', 'cooked', 'protein'),
(null, 'Bacalao (cocinado)', null, '{"kcal":105,"protein_g":23,"carbs_g":0,"fat_g":0.9,"fiber_g":0,"sodium_mg":90,"potassium_mg":400}', 'cooked', 'protein'),
(null, 'Salmón (cocinado)', null, '{"kcal":208,"protein_g":20,"carbs_g":0,"fat_g":13,"fiber_g":0,"sodium_mg":61,"potassium_mg":384}', 'cooked', 'protein'),
(null, 'Atún en conserva (en agua)', null, '{"kcal":116,"protein_g":26,"carbs_g":0,"fat_g":1,"fiber_g":0,"sodium_mg":320,"potassium_mg":250}', null, 'protein'),
(null, 'Sardinas en conserva (en aceite, escurrido)', null, '{"kcal":208,"protein_g":25,"carbs_g":0,"fat_g":11,"fiber_g":0,"sodium_mg":300,"potassium_mg":380}', null, 'protein'),
(null, 'Gambas (cocidas)', null, '{"kcal":99,"protein_g":24,"carbs_g":0.2,"fat_g":0.3,"fiber_g":0,"sodium_mg":230,"potassium_mg":220}', 'cooked', 'protein'),
(null, 'Huevo entero', null, '{"kcal":143,"protein_g":13,"carbs_g":0.7,"fat_g":9.5,"fiber_g":0,"sodium_mg":143,"potassium_mg":138}', 'cooked', 'protein'),
(null, 'Clara de huevo', null, '{"kcal":52,"protein_g":11,"carbs_g":0.7,"fat_g":0.2,"fiber_g":0,"sodium_mg":166,"potassium_mg":163}', 'cooked', 'protein'),
-- ---------------- Proteína vegetal ----------------
(null, 'Tofu firme', null, '{"kcal":144,"protein_g":15,"carbs_g":4,"fat_g":8.5,"fiber_g":1.5,"sodium_mg":15,"potassium_mg":150}', 'raw', 'protein'),
(null, 'Tempeh', null, '{"kcal":192,"protein_g":18,"carbs_g":9,"fat_g":11,"fiber_g":5,"sodium_mg":6,"potassium_mg":400}', 'raw', 'protein'),
(null, 'Lentejas (cocidas)', null, '{"kcal":116,"protein_g":9,"carbs_g":20,"fat_g":0.4,"fiber_g":7.9,"sodium_mg":2,"potassium_mg":369}', 'cooked', 'protein'),
(null, 'Garbanzos (cocidos)', null, '{"kcal":164,"protein_g":8.9,"carbs_g":27,"fat_g":2.6,"fiber_g":7.6,"sodium_mg":7,"potassium_mg":291}', 'cooked', 'protein'),
(null, 'Frijoles negros (cocidos)', null, '{"kcal":132,"protein_g":9,"carbs_g":24,"fat_g":0.5,"fiber_g":8.7,"sodium_mg":2,"potassium_mg":300}', 'cooked', 'protein'),
(null, 'Alubias (cocidas)', null, '{"kcal":127,"protein_g":8.7,"carbs_g":23,"fat_g":0.5,"fiber_g":6.4,"sodium_mg":2,"potassium_mg":350}', 'cooked', 'protein'),
-- ---------------- Carbohidratos ----------------
(null, 'Arroz blanco (cocido)', null, '{"kcal":130,"protein_g":2.7,"carbs_g":28,"fat_g":0.3,"fiber_g":0.4,"sodium_mg":4,"potassium_mg":35}', 'cooked', 'carbs'),
(null, 'Arroz integral (cocido)', null, '{"kcal":123,"protein_g":2.7,"carbs_g":26,"fat_g":1,"fiber_g":1.6,"sodium_mg":4,"potassium_mg":100}', 'cooked', 'carbs'),
(null, 'Pasta blanca (cocida)', null, '{"kcal":158,"protein_g":5.8,"carbs_g":31,"fat_g":0.9,"fiber_g":1.8,"sodium_mg":4,"potassium_mg":40}', 'cooked', 'carbs'),
(null, 'Pasta integral (cocida)', null, '{"kcal":150,"protein_g":6,"carbs_g":29,"fat_g":1,"fiber_g":4,"sodium_mg":4,"potassium_mg":60}', 'cooked', 'carbs'),
(null, 'Avena (en seco)', null, '{"kcal":379,"protein_g":13,"carbs_g":67,"fat_g":6.5,"fiber_g":10,"sodium_mg":6,"potassium_mg":362}', 'dry', 'carbs'),
(null, 'Pan blanco', null, '{"kcal":265,"protein_g":9,"carbs_g":49,"fat_g":3.2,"fiber_g":2.7,"sodium_mg":490,"potassium_mg":100}', null, 'carbs'),
(null, 'Pan integral', null, '{"kcal":250,"protein_g":10,"carbs_g":43,"fat_g":3.5,"fiber_g":7,"sodium_mg":430,"potassium_mg":180}', null, 'carbs'),
(null, 'Tortilla de trigo', null, '{"kcal":300,"protein_g":8,"carbs_g":60,"fat_g":5,"fiber_g":3,"sodium_mg":550,"potassium_mg":100}', null, 'carbs'),
(null, 'Patata (cocida, con piel)', null, '{"kcal":87,"protein_g":2,"carbs_g":20,"fat_g":0.1,"fiber_g":1.8,"sodium_mg":6,"potassium_mg":390}', 'cooked', 'carbs'),
(null, 'Batata (horneada)', null, '{"kcal":90,"protein_g":2,"carbs_g":21,"fat_g":0.2,"fiber_g":3,"sodium_mg":30,"potassium_mg":450}', 'cooked', 'carbs'),
(null, 'Tortitas de arroz', null, '{"kcal":390,"protein_g":8,"carbs_g":81,"fat_g":3,"fiber_g":0.9,"sodium_mg":280,"potassium_mg":50}', 'dry', 'carbs'),
(null, 'Azúcar de mesa', null, '{"kcal":387,"protein_g":0,"carbs_g":100,"fat_g":0,"fiber_g":0,"sodium_mg":1,"potassium_mg":1}', 'dry', 'carbs'),
(null, 'Miel', null, '{"kcal":304,"protein_g":0.3,"carbs_g":82,"fat_g":0,"fiber_g":0.2,"sodium_mg":1,"potassium_mg":52}', null, 'carbs'),
(null, 'Sirope de arce', null, '{"kcal":260,"protein_g":0,"carbs_g":67,"fat_g":0.1,"fiber_g":0,"sodium_mg":5,"potassium_mg":24}', null, 'carbs'),
-- ---------------- Frutas ----------------
(null, 'Plátano', null, '{"kcal":89,"protein_g":1.1,"carbs_g":23,"fat_g":0.3,"fiber_g":2.6,"sodium_mg":1,"potassium_mg":358}', 'raw', 'fruit'),
(null, 'Manzana', null, '{"kcal":52,"protein_g":0.3,"carbs_g":14,"fat_g":0.2,"fiber_g":2.4,"sodium_mg":1,"potassium_mg":107}', 'raw', 'fruit'),
(null, 'Naranja', null, '{"kcal":47,"protein_g":0.9,"carbs_g":12,"fat_g":0.1,"fiber_g":2.4,"sodium_mg":0,"potassium_mg":181}', 'raw', 'fruit'),
(null, 'Fresas', null, '{"kcal":32,"protein_g":0.7,"carbs_g":7.7,"fat_g":0.3,"fiber_g":2,"sodium_mg":1,"potassium_mg":153}', 'raw', 'fruit'),
(null, 'Arándanos', null, '{"kcal":57,"protein_g":0.7,"carbs_g":14,"fat_g":0.3,"fiber_g":2.4,"sodium_mg":1,"potassium_mg":77}', 'raw', 'fruit'),
(null, 'Kiwi', null, '{"kcal":61,"protein_g":1.1,"carbs_g":15,"fat_g":0.5,"fiber_g":3,"sodium_mg":2,"potassium_mg":310}', 'raw', 'fruit'),
(null, 'Aguacate (palta)', null, '{"kcal":160,"protein_g":2,"carbs_g":8.5,"fat_g":15,"fiber_g":6.7,"sodium_mg":7,"potassium_mg":485}', 'raw', 'fruit'),
(null, 'Dátiles secos', null, '{"kcal":277,"protein_g":2.5,"carbs_g":75,"fat_g":0.5,"fiber_g":8,"sodium_mg":1,"potassium_mg":650}', 'dry', 'fruit'),
-- ---------------- Verduras ----------------
(null, 'Brócoli (cocinado)', null, '{"kcal":35,"protein_g":2.4,"carbs_g":7,"fat_g":0.4,"fiber_g":3,"sodium_mg":30,"potassium_mg":293}', 'cooked', 'vegetable'),
(null, 'Espinacas (cocidas)', null, '{"kcal":23,"protein_g":3,"carbs_g":3.6,"fat_g":0.4,"fiber_g":2.2,"sodium_mg":80,"potassium_mg":460}', 'cooked', 'vegetable'),
(null, 'Judías verdes (congeladas, cocidas)', null, '{"kcal":31,"protein_g":1.8,"carbs_g":7,"fat_g":0.2,"fiber_g":2.7,"sodium_mg":6,"potassium_mg":211}', 'cooked', 'vegetable'),
(null, 'Calabacín (cocinado)', null, '{"kcal":17,"protein_g":1.2,"carbs_g":3.1,"fat_g":0.3,"fiber_g":1.6,"sodium_mg":4,"potassium_mg":261}', 'cooked', 'vegetable'),
(null, 'Tomate', null, '{"kcal":18,"protein_g":0.9,"carbs_g":3.9,"fat_g":0.2,"fiber_g":1.2,"sodium_mg":5,"potassium_mg":237}', 'raw', 'vegetable'),
(null, 'Lechuga', null, '{"kcal":15,"protein_g":1.4,"carbs_g":2.9,"fat_g":0.2,"fiber_g":1.3,"sodium_mg":8,"potassium_mg":190}', 'raw', 'vegetable'),
(null, 'Zanahoria (cruda)', null, '{"kcal":41,"protein_g":0.9,"carbs_g":10,"fat_g":0.2,"fiber_g":2.8,"sodium_mg":69,"potassium_mg":320}', 'raw', 'vegetable'),
-- ---------------- Grasas ----------------
(null, 'Aceite de oliva virgen extra', null, '{"kcal":884,"protein_g":0,"carbs_g":0,"fat_g":100,"fiber_g":0,"sodium_mg":0,"potassium_mg":0}', null, 'fat'),
(null, 'Mantequilla de cacahuete', null, '{"kcal":588,"protein_g":25,"carbs_g":20,"fat_g":50,"fiber_g":6,"sodium_mg":420,"potassium_mg":650}', null, 'fat'),
(null, 'Almendras', null, '{"kcal":579,"protein_g":21,"carbs_g":22,"fat_g":50,"fiber_g":12.5,"sodium_mg":1,"potassium_mg":733}', null, 'fat'),
(null, 'Nueces', null, '{"kcal":654,"protein_g":15,"carbs_g":14,"fat_g":65,"fiber_g":6.7,"sodium_mg":2,"potassium_mg":441}', null, 'fat'),
(null, 'Anacardos', null, '{"kcal":553,"protein_g":18,"carbs_g":30,"fat_g":44,"fiber_g":3.3,"sodium_mg":12,"potassium_mg":660}', null, 'fat'),
(null, 'Cacahuetes (tostados, sin sal)', null, '{"kcal":567,"protein_g":26,"carbs_g":28,"fat_g":49,"fiber_g":8,"sodium_mg":5,"potassium_mg":650}', null, 'fat'),
-- ---------------- Lácteos ----------------
(null, 'Leche entera', null, '{"kcal":61,"protein_g":3.2,"carbs_g":4.8,"fat_g":3.3,"fiber_g":0,"sodium_mg":44,"potassium_mg":150}', null, 'dairy'),
(null, 'Leche desnatada', null, '{"kcal":34,"protein_g":3.4,"carbs_g":4.8,"fat_g":0.2,"fiber_g":0,"sodium_mg":42,"potassium_mg":150}', null, 'dairy'),
(null, 'Yogur griego 0% (natural)', null, '{"kcal":59,"protein_g":10,"carbs_g":3.6,"fat_g":0.2,"fiber_g":0,"sodium_mg":36,"potassium_mg":141}', null, 'dairy'),
(null, 'Queso cottage (low fat)', null, '{"kcal":84,"protein_g":11,"carbs_g":3,"fat_g":2,"fiber_g":0,"sodium_mg":360,"potassium_mg":104}', null, 'dairy'),
(null, 'Mozzarella (part-skim)', null, '{"kcal":270,"protein_g":18,"carbs_g":2,"fat_g":21,"fiber_g":0,"sodium_mg":460,"potassium_mg":80}', null, 'dairy'),
(null, 'Parmesano (rallado)', null, '{"kcal":410,"protein_g":36,"carbs_g":4,"fat_g":28,"fiber_g":0,"sodium_mg":1600,"potassium_mg":120}', null, 'dairy'),
(null, 'Mantequilla', null, '{"kcal":717,"protein_g":0.7,"carbs_g":0.1,"fat_g":81,"fiber_g":0,"sodium_mg":60,"potassium_mg":20}', null, 'dairy'),
-- ---------------- Otros ----------------
(null, 'Hummus', null, '{"kcal":240,"protein_g":8,"carbs_g":14,"fat_g":18,"fiber_g":6,"sodium_mg":380,"potassium_mg":250}', null, 'other'),
(null, 'Chocolate negro 85%', null, '{"kcal":592,"protein_g":8,"carbs_g":20,"fat_g":50,"fiber_g":10,"sodium_mg":20,"potassium_mg":500}', null, 'other'),
(null, 'Whey protein (concentrado, ~78% prot)', null, '{"kcal":376,"protein_g":78,"carbs_g":8,"fat_g":4,"fiber_g":0,"sodium_mg":130,"potassium_mg":400}', 'dry', 'supplement')
) as v(user_id, name, brand, per_100g, state_at_100g, category)
where not exists (
  select 1 from public.foods f
  where f.user_id is null and f.name = v.name
);