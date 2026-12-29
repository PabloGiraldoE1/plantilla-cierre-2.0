var a=`Ha sido un gusto ayudarte. En breve recibirás un correo con la resolución del incidente y una breve encuesta de satisfacción. Solo tomará 3 minutos y tus comentarios nos ayudan a mejorar. ¡Gracias por tu confianza!`;function i(o){return`Soluci\xF3n: ${o.descripcion}

${a}

Confirmar operatividad del usuario Afectado (SI/NO): ${o.confirmacionUsuario.toUpperCase()}`.trim()}export{i as n,a as t};