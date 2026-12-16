using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Features.MealPlans;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Типы питания (RO, BB, HB, FB, AI), цена за человека за ночь.</summary>
[Route("api/v1/meal-plans")]
public class MealPlansController(IMealPlanService service)
    : DictionaryControllerBase<MealPlanListItemDto, MealPlanDto, CreateMealPlanDto, UpdateMealPlanDto>(service);
