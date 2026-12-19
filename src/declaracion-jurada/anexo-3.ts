// El texto del Anexo 3 del documento del taller: lo que el egresado declara bajo
// juramento. Joel (13/12, pregunta 29): dice "Taller Trabajo de Investigación" y
// "S/ 4,600" donde el Anexo 3 dice "taller de tesis" y "S/. 4600". Joel (19/12, P28): el
// punto 5 dice "avance del trabajo de investigación" donde decía "avance de la tesis".
// Está en un solo lugar para la DJ de la página (el empaquetado lo pone en ingreso.html)
// y para el PDF de la DJ (H7).
import { COSTO_DEL_TALLER } from '../preinscripcion/costo-del-taller.ts'

export const DECLARACIONES_DEL_ANEXO_3 = `<p>Ante Ud. con el debido respeto me presento y DECLARO BAJO JURAMENTO QUE:</p>
<ol id="dj-declaraciones">
  <li>
    Las copias fotostáticas que adjunto corresponden a documentos válidos y auténticos.
    (DNI)
  </li>
  <li>No tengo ningún tipo de deudas pendientes con la USMP.</li>
  <li>
    Conozco y acepto que la asistencia a clases teóricas y prácticas son obligatorias, si
    acumulo más del 30% de inasistencias, quedaré automáticamente desaprobado del mismo.
  </li>
  <li>
    Acepto que es mi responsabilidad presentar la propuesta del proyecto a desarrollar solo
    durante la duración del Taller Trabajo de Investigación.
  </li>
  <li>
    Acepto que, en el desarrollo del Taller Trabajo de Investigación, estaré sujeto a las
    evaluaciones del avance del trabajo de investigación, en caso no se me declare apto o
    no culmine el proyecto por problemas de asistencia quedaré automáticamente desaprobado
    del mismo.
  </li>
  <li>Acepto que el costo del Taller Trabajo de Investigación es de ${COSTO_DEL_TALLER}.</li>
  <li>
    Acepto que solo podré solicitar mi retiro hasta la primera semana de iniciado el taller
    perdiendo todo derecho de devolución.
  </li>
  <li>
    Acepto que conozco los procedimientos que deberé cumplir para la obtención del grado
    académico de acuerdo al Reglamento de Grados y Títulos vigente.
    <ul>
      <li>Derecho de grado académico: S/.2340 para Maestría.</li>
      <li>Contar con el Grado académico de Bachiller.</li>
      <li>
        Acreditar con un certificado o constancia el dominio de un idioma extranjero o
        lengua nativa.
      </li>
    </ul>
  </li>
  <li>
    Acepto las normas y procedimientos establecidos para la calificación de las
    evaluaciones del taller, la nota o el informe aprobado del asesor solo lo declara apto
    para el pase a los jurados evaluadores.
  </li>
  <li>
    Conozco y acepto que mi trabajo será evaluado por los jurados designados por la
    universidad. En caso de recibir observaciones, me comprometo a subsanarlas dentro de
    los plazos establecidos. Asimismo, en el caso de la tesis, conozco que la sustentación
    se realizará ante un jurado evaluador y que, de resultar desaprobado, tendré una
    segunda oportunidad para levantar las observaciones y/o efectuar las mejoras
    requeridas en un plazo no mayor de 30 días calendario. De desaprobar nuevamente,
    deberé optar por otra modalidad de obtención del grado o título, conforme a la
    normativa vigente.
  </li>
  <li>
    Conozco y acepto que el cronograma de entrega de documentos a los jurados evaluadores
    podrá ser modificado, por lo que me comprometo a mantener disponibilidad para atender
    oportunamente los requerimientos que se presenten.
  </li>
</ol>
<p>
  Declaro finalmente, que esta declaración expresa la verdad y admito que cualquier falta
  de probidad detectada en ella o en el expediente que presento determinará la invalidez de
  este proceso de inscripción y de los derechos que de él se deriven.
</p>`
