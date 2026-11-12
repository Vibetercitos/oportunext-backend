# Design

Las consultas de listado mantienen su paginación actual. Después de obtener la página, los adaptadores consultan en lote los perfiles de esos usuarios y los recuentos de convocatorias de esas organizaciones. Son lecturas de otros módulos y no exponen claves de archivos ni datos de denuncias.
