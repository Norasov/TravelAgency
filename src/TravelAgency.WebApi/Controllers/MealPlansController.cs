using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Features.MealPlans;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Типы питания (RO, BB, HB, FB, AI), цена за человека за ночь.</summary>
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/meal-plans")]
public class MealPlansController(IMealPlanService service)
    : DictionaryControllerBase<MealPlanListItemDto, MealPlanDto, CreateMealPlanDto, UpdateMealPlanDto>(service);
